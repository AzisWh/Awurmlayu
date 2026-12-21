using System.Text.RegularExpressions;
using Awurun.Api.Data;
using Awurun.Api.DTOs;
using Awurun.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Awurun.Api.Services;

public partial class EventService(
    AppDbContext db,
    AuthorizationService auth,
    IWebHostEnvironment env,
    ILogger<EventService> logger)
{
    private static readonly Dictionary<string, string> AllowedPosterMimeTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        ["image/jpeg"] = ".jpg",
        ["image/png"] = ".png",
        ["image/webp"] = ".webp"
    };

    private const long MaxPosterBytes = 5 * 1024 * 1024; // 5 MB

    public string PosterRootPath => Path.Combine(env.ContentRootPath, "Storage", "event-posters");

    public async Task<Event> CreateAsync(User actor, CreateEventFormRequest req, CancellationToken ct = default)
    {
        var community = await auth.GetManagedCommunityOrThrowAsync(actor, req.CommunityId, ct);
        var (startsAtUtc, endsAtUtc, regStartsUtc, regEndsUtc) = ParseAndValidateDates(
            req.StartsAtLocal, req.EndsAtLocal, req.RegistrationStartsAtLocal, req.RegistrationEndsAtLocal, req.Timezone);

        if (req.Capacity is <= 0)
        {
            throw new DomainException("Event capacity must be a positive integer.", "capacity");
        }

        string? posterPath = null;
        if (req.Poster is not null)
        {
            posterPath = await SavePosterAsync(req.Poster, ct);
        }

        try
        {
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            var slug = await GenerateUniqueSlugAsync(community.Id, req.Title, null, ct);

            var ev = new Event
            {
                CommunityId = community.Id,
                Title = req.Title.Trim(),
                Slug = slug,
                Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim(),
                PosterPath = posterPath,
                LocationName = req.LocationName.Trim(),
                LocationAddress = string.IsNullOrWhiteSpace(req.LocationAddress) ? null : req.LocationAddress.Trim(),
                Latitude = req.Latitude,
                Longitude = req.Longitude,
                StartsAt = startsAtUtc,
                EndsAt = endsAtUtc,
                Timezone = req.Timezone.Trim(),
                RegistrationStartsAt = regStartsUtc,
                RegistrationEndsAt = regEndsUtc,
                Capacity = req.Capacity,
                Status = EventStatus.Draft,
                CreatedBy = actor.Id,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            db.Events.Add(ev);
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            ev.Community = community;
            ev.Creator = actor;
            return ev;
        }
        catch
        {
            DeletePosterQuietly(posterPath);
            throw;
        }
    }

    public async Task<Event> UpdateAsync(User actor, long eventId, UpdateEventFormRequest req, CancellationToken ct = default)
    {
        var ev = await db.Events
            .Include(e => e.Community)
            .Include(e => e.Creator)
            .FirstOrDefaultAsync(e => e.Id == eventId, ct)
            ?? throw new NotFoundException("Event not found.");

        if (!auth.CanManageCommunityContent(actor, ev.CommunityId))
        {
            throw new ForbiddenException("You do not have permission to edit this event.");
        }

        if (!ev.CanBeEdited())
        {
            throw new DomainException("Cancelled or completed events cannot be edited.", "status");
        }

        if (req.RemovePoster && req.Poster is null && ev.Status == EventStatus.Published)
        {
            throw new DomainException("A published event must keep a poster.", "poster");
        }

        var (startsAtUtc, endsAtUtc, regStartsUtc, regEndsUtc) = ParseAndValidateDates(
            req.StartsAtLocal, req.EndsAtLocal, req.RegistrationStartsAtLocal, req.RegistrationEndsAtLocal, req.Timezone);

        if (req.Capacity is <= 0)
        {
            throw new DomainException("Event capacity must be a positive integer.", "capacity");
        }

        string? newPosterPath = req.Poster is not null ? await SavePosterAsync(req.Poster, ct) : null;
        var oldPosterPath = ev.PosterPath;

        try
        {
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            ev.Title = req.Title.Trim();
            ev.Slug = await GenerateUniqueSlugAsync(ev.CommunityId, req.Title, ev.Id, ct);
            ev.Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim();
            ev.LocationName = req.LocationName.Trim();
            ev.LocationAddress = string.IsNullOrWhiteSpace(req.LocationAddress) ? null : req.LocationAddress.Trim();
            ev.Latitude = req.Latitude;
            ev.Longitude = req.Longitude;
            ev.StartsAt = startsAtUtc;
            ev.EndsAt = endsAtUtc;
            ev.Timezone = req.Timezone.Trim();
            ev.RegistrationStartsAt = regStartsUtc;
            ev.RegistrationEndsAt = regEndsUtc;
            ev.Capacity = req.Capacity;

            if (newPosterPath is not null)
            {
                ev.PosterPath = newPosterPath;
            }
            else if (req.RemovePoster)
            {
                ev.PosterPath = null;
            }

            ev.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        }
        catch
        {
            DeletePosterQuietly(newPosterPath);
            throw;
        }

        if (oldPosterPath is not null && oldPosterPath != ev.PosterPath)
        {
            DeletePosterQuietly(oldPosterPath);
        }

        return ev;
    }

    public async Task<Event> PublishAsync(User actor, long eventId, CancellationToken ct = default)
    {
        var ev = await db.Events
            .Include(e => e.Community)
            .Include(e => e.Creator)
            .FirstOrDefaultAsync(e => e.Id == eventId, ct)
            ?? throw new NotFoundException("Event not found.");

        if (!auth.CanManageCommunityContent(actor, ev.CommunityId))
        {
            throw new ForbiddenException("You do not have permission to publish this event.");
        }

        if (ev.Status == EventStatus.Published)
        {
            return ev;
        }

        if (!ev.CanBePublished())
        {
            throw new DomainException("Only draft events can be published.", "status");
        }

        var fullPosterPath = ResolvePosterFullPath(ev.PosterPath);
        if (fullPosterPath is null || !File.Exists(fullPosterPath) || !HasAllowedImageExtension(fullPosterPath))
        {
            throw new DomainException("A valid poster is required before publishing.", "poster");
        }

        if (string.IsNullOrWhiteSpace(ev.Title) || string.IsNullOrWhiteSpace(ev.LocationName))
        {
            throw new DomainException("Event title and location are required before publishing.", "title");
        }

        if (ev.EndsAt <= ev.StartsAt)
        {
            throw new DomainException("The event end must be later than its start.", "ends_at_local");
        }

        if (!TimezoneHelper.IsValidTimezone(ev.Timezone))
        {
            throw new DomainException("The event timezone is invalid.", "timezone");
        }

        if (ev.RegistrationStartsAt.HasValue && ev.RegistrationEndsAt.HasValue
            && ev.RegistrationEndsAt.Value <= ev.RegistrationStartsAt.Value)
        {
            throw new DomainException("The registration end must be later than its start.", "registration_ends_at_local");
        }

        if (ev.Capacity is <= 0)
        {
            throw new DomainException("Event capacity must be a positive integer.", "capacity");
        }

        ev.Status = EventStatus.Published;
        ev.PublishedAt ??= DateTime.UtcNow;
        ev.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);
        return ev;
    }

    public async Task<Event> CancelAsync(User actor, long eventId, CancellationToken ct = default)
    {
        var ev = await db.Events
            .Include(e => e.Community)
            .Include(e => e.Creator)
            .FirstOrDefaultAsync(e => e.Id == eventId, ct)
            ?? throw new NotFoundException("Event not found.");

        if (!auth.CanManageCommunityContent(actor, ev.CommunityId))
        {
            throw new ForbiddenException("You do not have permission to cancel this event.");
        }

        if (!ev.CanBeCancelled())
        {
            throw new DomainException("Only published events can be cancelled or completed.", "status");
        }

        ev.Status = EventStatus.Cancelled;
        ev.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return ev;
    }

    public async Task<Event> CompleteAsync(User actor, long eventId, CancellationToken ct = default)
    {
        var ev = await db.Events
            .Include(e => e.Community)
            .Include(e => e.Creator)
            .FirstOrDefaultAsync(e => e.Id == eventId, ct)
            ?? throw new NotFoundException("Event not found.");

        if (!auth.CanManageCommunityContent(actor, ev.CommunityId))
        {
            throw new ForbiddenException("You do not have permission to complete this event.");
        }

        if (!ev.CanBeCompleted())
        {
            throw new DomainException("Only published events can be cancelled or completed.", "status");
        }

        ev.Status = EventStatus.Completed;
        ev.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return ev;
    }

    public async Task DeleteAsync(User actor, long eventId, CancellationToken ct = default)
    {
        var ev = await db.Events.FirstOrDefaultAsync(e => e.Id == eventId, ct)
            ?? throw new NotFoundException("Event not found.");

        if (!auth.CanManageCommunityContent(actor, ev.CommunityId))
        {
            throw new ForbiddenException("You do not have permission to delete this event.");
        }

        if (!ev.CanBeDeleted())
        {
            throw new DomainException("Only draft events can be deleted.", "event");
        }

        var posterPath = ev.PosterPath;
        db.Events.Remove(ev);
        await db.SaveChangesAsync(ct);
        DeletePosterQuietly(posterPath);
    }

    public (string FullPath, string ContentType) GetPosterFile(Event ev)
    {
        var fullPath = ResolvePosterFullPath(ev.PosterPath);
        if (fullPath is null || !File.Exists(fullPath))
        {
            throw new NotFoundException("Event poster not found.");
        }

        var ext = Path.GetExtension(fullPath).ToLowerInvariant();
        var contentType = ext switch
        {
            ".png" => "image/png",
            ".webp" => "image/webp",
            _ => "image/jpeg"
        };

        return (fullPath, contentType);
    }

    public bool HasExistingPoster(Event ev)
    {
        var fullPath = ResolvePosterFullPath(ev.PosterPath);
        return fullPath is not null && File.Exists(fullPath);
    }

    private string? ResolvePosterFullPath(string? relativePath)
    {
        if (string.IsNullOrWhiteSpace(relativePath))
        {
            return null;
        }

        var fileName = Path.GetFileName(relativePath);
        return Path.Combine(PosterRootPath, fileName);
    }

    private async Task<string> SavePosterAsync(IFormFile file, CancellationToken ct)
    {
        if (file.Length <= 0 || file.Length > MaxPosterBytes)
        {
            throw new DomainException("Poster must be a non-empty image up to 5 MB.", "poster");
        }

        if (!AllowedPosterMimeTypes.TryGetValue(file.ContentType, out var ext))
        {
            throw new DomainException("Poster must be a JPEG, PNG, or WebP image.", "poster");
        }

        Directory.CreateDirectory(PosterRootPath);
        var fileName = $"{Guid.NewGuid():N}{ext}";
        var fullPath = Path.Combine(PosterRootPath, fileName);

        await using var stream = File.Create(fullPath);
        await file.CopyToAsync(stream, ct);

        return $"event-posters/{fileName}";
    }

    private void DeletePosterQuietly(string? relativePath)
    {
        try
        {
            var fullPath = ResolvePosterFullPath(relativePath);
            if (fullPath is not null && File.Exists(fullPath))
            {
                File.Delete(fullPath);
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Could not delete poster file {PosterPath}", relativePath);
        }
    }

    private static bool HasAllowedImageExtension(string path)
    {
        var ext = Path.GetExtension(path).ToLowerInvariant();
        return ext is ".jpg" or ".jpeg" or ".png" or ".webp";
    }

    private static (DateTime StartsAt, DateTime EndsAt, DateTime? RegStarts, DateTime? RegEnds) ParseAndValidateDates(
        string startsAtLocal,
        string endsAtLocal,
        string? regStartsLocal,
        string? regEndsLocal,
        string timezone)
    {
        var startsAt = TimezoneHelper.ParseLocalDateTimeToUtc(startsAtLocal, timezone, "starts_at_local");
        var endsAt = TimezoneHelper.ParseLocalDateTimeToUtc(endsAtLocal, timezone, "ends_at_local");

        if (endsAt <= startsAt)
        {
            throw new DomainException("The event end must be later than its start.", "ends_at_local");
        }

        DateTime? regStarts = string.IsNullOrWhiteSpace(regStartsLocal)
            ? null
            : TimezoneHelper.ParseLocalDateTimeToUtc(regStartsLocal, timezone, "registration_starts_at_local");

        DateTime? regEnds = string.IsNullOrWhiteSpace(regEndsLocal)
            ? null
            : TimezoneHelper.ParseLocalDateTimeToUtc(regEndsLocal, timezone, "registration_ends_at_local");

        if (regStarts.HasValue && regEnds.HasValue && regEnds.Value <= regStarts.Value)
        {
            throw new DomainException("The registration end must be later than its start.", "registration_ends_at_local");
        }

        return (startsAt, endsAt, regStarts, regEnds);
    }

    private async Task<string> GenerateUniqueSlugAsync(long communityId, string title, long? exceptEventId, CancellationToken ct)
    {
        var baseSlug = Slugify(title);
        if (baseSlug.Length > 240)
        {
            baseSlug = baseSlug[..240].TrimEnd('-');
        }
        if (string.IsNullOrEmpty(baseSlug))
        {
            baseSlug = "event";
        }

        var candidate = baseSlug;
        var suffix = 2;

        while (await db.Events.AnyAsync(
                   e => e.CommunityId == communityId
                        && e.Slug == candidate
                        && (!exceptEventId.HasValue || e.Id != exceptEventId.Value),
                   ct))
        {
            var suffixStr = $"-{suffix}";
            var maxPrefix = Math.Max(1, 240 - suffixStr.Length);
            candidate = $"{(baseSlug.Length > maxPrefix ? baseSlug[..maxPrefix].TrimEnd('-') : baseSlug)}{suffixStr}";
            suffix++;
        }

        return candidate;
    }

    private static string Slugify(string text)
    {
        var lower = text.Trim().ToLowerInvariant();
        var cleaned = NonAlphaNumRegex().Replace(lower, "-");
        return MultiDashRegex().Replace(cleaned, "-").Trim('-');
    }

    [GeneratedRegex("[^a-z0-9]+")]
    private static partial Regex NonAlphaNumRegex();

    [GeneratedRegex("-{2,}")]
    private static partial Regex MultiDashRegex();
}
