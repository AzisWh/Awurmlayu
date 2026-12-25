using System.Text.Json;
using Awurun.Api.Data;
using Awurun.Api.DTOs;
using Awurun.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Awurun.Api.Services;

public class KalcerCheckService(
    AppDbContext db,
    IGeminiVisionClient geminiVisionClient)
{
    public const long MaxPhotoBytes = 2 * 1024 * 1024; // 2 MB
    public const int MaxValidChecksPerActivity = 3;
    public const int MaxValidChecksPerUserPerDay = 5;
    public const int MaxTotalCallsPerUserPerDay = 12;

    private static readonly HashSet<string> AllowedMimeTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp"
    };

    private static readonly JsonSerializerOptions StorageJsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
        PropertyNameCaseInsensitive = true
    };

    public async Task<KalcerCheckResponse> CheckActivityPhotoAsync(
        User actor,
        long activityId,
        IFormFile? photo,
        CancellationToken ct = default)
    {
        if (photo is null || photo.Length <= 0)
        {
            throw new DomainException("Please take or choose a photo first.", "photo");
        }

        if (photo.Length > MaxPhotoBytes)
        {
            throw new DomainException(
                "That photo is too large. Please pick a smaller image or take a new photo with the camera.",
                "photo");
        }

        byte[] imageBytes;
        using (var ms = new MemoryStream((int)Math.Min(photo.Length, MaxPhotoBytes)))
        {
            await using var stream = photo.OpenReadStream();
            await stream.CopyToAsync(ms, ct);
            imageBytes = ms.ToArray();
        }

        return await CheckActivityPhotoBytesAsync(
            actor,
            activityId,
            imageBytes,
            photo.ContentType,
            photo.FileName,
            ct);
    }

    public async Task<KalcerCheckResponse> CheckActivityPhotoBase64Async(
        User actor,
        long activityId,
        KalcerCheckBase64Request? req,
        CancellationToken ct = default)
    {
        if (req is null || string.IsNullOrWhiteSpace(req.PhotoBase64))
        {
            throw new DomainException("Please take or choose a photo first.", "photo");
        }

        var raw = req.PhotoBase64.Trim();
        var commaIdx = raw.IndexOf(',');
        if (raw.StartsWith("data:", StringComparison.OrdinalIgnoreCase) && commaIdx > 0)
        {
            raw = raw[(commaIdx + 1)..];
        }

        byte[] imageBytes;
        try
        {
            imageBytes = Convert.FromBase64String(raw);
        }
        catch (FormatException)
        {
            throw new DomainException(
                "We couldn't read that photo properly. Please retake the photo and try again.",
                "photo");
        }

        return await CheckActivityPhotoBytesAsync(
            actor,
            activityId,
            imageBytes,
            req.MimeType ?? "image/jpeg",
            "kalcer-fit.jpg",
            ct);
    }

    private async Task<KalcerCheckResponse> CheckActivityPhotoBytesAsync(
        User actor,
        long activityId,
        byte[] imageBytes,
        string? contentType,
        string? fileName,
        CancellationToken ct)
    {
        var activity = await db.RunningActivities.FirstOrDefaultAsync(a => a.Id == activityId, ct)
            ?? throw new NotFoundException("We couldn't find that run.");

        if (activity.UserId != actor.Id && !actor.IsSuperAdmin)
        {
            throw new ForbiddenException("You can only run Kalcer Check on your own runs.");
        }

        if (imageBytes.Length == 0)
        {
            throw new DomainException("Please take or choose a photo first.", "photo");
        }

        if (imageBytes.Length > MaxPhotoBytes)
        {
            throw new DomainException(
                "That photo is too large. Please pick a smaller image or take a new photo with the camera.",
                "photo");
        }

        var normalizedMime = NormalizeMimeType(contentType, fileName);
        if (normalizedMime is null)
        {
            throw new DomainException(
                "We can only scan standard photos (JPG, PNG, or WEBP). Please choose another image.",
                "photo");
        }

        // Per-activity limit (valid checks only)
        if (activity.KalcerCheckCount >= MaxValidChecksPerActivity)
        {
            throw new TooManyRequestsException(
                $"You've already scanned this run {MaxValidChecksPerActivity} times. Each run can be checked up to {MaxValidChecksPerActivity} times.");
        }

        // DB-backed daily rate limits (IIS-restart-safe for MonsterASP)
        var utcTodayStart = DateTime.UtcNow.Date;
        var todayLogs = await db.KalcerCheckLogs
            .Where(l => l.UserId == actor.Id && l.CreatedAt >= utcTodayStart)
            .Select(l => l.IsValid)
            .ToListAsync(ct);

        var validToday = todayLogs.Count(v => v);
        var totalToday = todayLogs.Count;

        if (validToday >= MaxValidChecksPerUserPerDay)
        {
            throw new TooManyRequestsException(
                $"You've used all {MaxValidChecksPerUserPerDay} Kalcer Checks for today. Come back tomorrow for fresh scans.");
        }

        if (totalToday >= MaxTotalCallsPerUserPerDay)
        {
            throw new TooManyRequestsException(
                "You've reached today's photo scan limit. Come back tomorrow and try again.");
        }

        // Detect actual format from header bytes when possible to protect against spoofed extensions
        var detectedMime = DetectMimeFromMagicBytes(imageBytes) ?? normalizedMime;
        if (!AllowedMimeTypes.Contains(detectedMime))
        {
            throw new DomainException(
                "We can only scan standard photos (JPG, PNG, or WEBP). Please choose another image.",
                "photo");
        }

        var analysis = await geminiVisionClient.AnalyzeRunningOutfitAsync(imageBytes, detectedMime, ct);
        var nowUtc = DateTime.UtcNow;
        var outcome = KalcerScoringService.Evaluate(analysis, nowUtc);

        // Record audit log for daily rate limiting
        db.KalcerCheckLogs.Add(new KalcerCheckLog
        {
            UserId = actor.Id,
            ActivityId = activity.Id,
            IsValid = outcome.IsValid,
            CreatedAt = nowUtc
        });

        if (outcome.IsValid && outcome.Result is not null)
        {
            activity.KalcerVerdict = outcome.Result.Verdict;
            activity.KalcerScore = outcome.Result.Score;
            activity.KalcerResultJson = SerializeResult(outcome.Result);
            activity.KalcerCheckCount += 1;
            activity.UpdatedAt = nowUtc;
        }

        await db.SaveChangesAsync(ct);

        var nextValidToday = validToday + (outcome.IsValid ? 1 : 0);
        var dailyRemaining = Math.Max(0, MaxValidChecksPerUserPerDay - nextValidToday);

        return new KalcerCheckResponse(
            IsValid: outcome.IsValid,
            InvalidReason: outcome.InvalidReason,
            FramingFeedback: outcome.FramingFeedback,
            Result: outcome.Result,
            ChecksUsedOnActivity: activity.KalcerCheckCount,
            MaxChecksPerActivity: MaxValidChecksPerActivity,
            DailyChecksRemaining: dailyRemaining);
    }

    public static string SerializeResult(KalcerResultDto result) =>
        JsonSerializer.Serialize(result, StorageJsonOptions);

    public static KalcerResultDto? DeserializeResult(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return null;
        }

        try
        {
            return JsonSerializer.Deserialize<KalcerResultDto>(json, StorageJsonOptions);
        }
        catch
        {
            return null;
        }
    }

    private static string? NormalizeMimeType(string? contentType, string? fileName)
    {
        var ct = contentType?.Split(';')[0].Trim().ToLowerInvariant();
        if (!string.IsNullOrWhiteSpace(ct) && AllowedMimeTypes.Contains(ct))
        {
            return ct == "image/jpg" ? "image/jpeg" : ct;
        }

        var ext = Path.GetExtension(fileName ?? string.Empty).ToLowerInvariant();
        return ext switch
        {
            ".jpg" or ".jpeg" => "image/jpeg",
            ".png" => "image/png",
            ".webp" => "image/webp",
            _ => null
        };
    }

    private static string? DetectMimeFromMagicBytes(byte[] bytes)
    {
        if (bytes.Length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF)
        {
            return "image/jpeg";
        }

        if (bytes.Length >= 8
            && bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47
            && bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A)
        {
            return "image/png";
        }

        if (bytes.Length >= 12
            && bytes[0] == 0x52 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x46
            && bytes[8] == 0x57 && bytes[9] == 0x45 && bytes[10] == 0x42 && bytes[11] == 0x50)
        {
            return "image/webp";
        }

        return null;
    }
}
