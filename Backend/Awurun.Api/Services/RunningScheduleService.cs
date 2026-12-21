using Awurun.Api.Data;
using Awurun.Api.DTOs;
using Awurun.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Awurun.Api.Services;

public class RunningScheduleService(AppDbContext db, AuthorizationService auth)
{
    public async Task<RunningSchedule> CreateAsync(User actor, CreateScheduleRequest req, CancellationToken ct = default)
    {
        var community = await auth.GetManagedCommunityOrThrowAsync(actor, req.CommunityId, ct);
        var date = TimezoneHelper.ParseDate(req.ScheduleDate, "schedule_date");
        var time = TimezoneHelper.ParseTime(req.StartTime, "start_time");
        var startsAtUtc = TimezoneHelper.LocalToUtc(date, time, req.Timezone);

        ValidateOptionalMetrics(req.DurationMinutes, req.DistanceKm, req.Latitude, req.Longitude);

        var schedule = new RunningSchedule
        {
            CommunityId = community.Id,
            Title = req.Title.Trim(),
            Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim(),
            ScheduleDate = date,
            StartsAt = startsAtUtc,
            Timezone = req.Timezone.Trim(),
            DurationMinutes = req.DurationMinutes,
            Location = string.IsNullOrWhiteSpace(req.Location) ? null : req.Location.Trim(),
            Latitude = req.Latitude,
            Longitude = req.Longitude,
            DistanceKm = req.DistanceKm,
            Difficulty = NormalizeDifficulty(req.Difficulty),
            Status = RunningScheduleStatus.Scheduled,
            CreatedBy = actor.Id,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        db.RunningSchedules.Add(schedule);
        await db.SaveChangesAsync(ct);

        schedule.Community = community;
        return schedule;
    }

    public async Task<RunningSchedule> UpdateAsync(User actor, long scheduleId, UpdateScheduleRequest req, CancellationToken ct = default)
    {
        var schedule = await db.RunningSchedules
            .Include(s => s.Community)
            .FirstOrDefaultAsync(s => s.Id == scheduleId, ct)
            ?? throw new NotFoundException("Running schedule not found.");

        if (!auth.CanManageCommunityContent(actor, schedule.CommunityId))
        {
            throw new ForbiddenException("You do not have permission to update this schedule.");
        }

        if (!schedule.CanBeEdited())
        {
            throw new DomainException("Cancelled or completed schedules cannot be edited.", "status");
        }

        ValidateOptionalMetrics(req.DurationMinutes, req.DistanceKm, req.Latitude, req.Longitude);

        // Preserve occurrence date for recurring occurrences
        var date = schedule.RecurringScheduleId.HasValue
            ? schedule.ScheduleDate
            : (!string.IsNullOrWhiteSpace(req.ScheduleDate)
                ? TimezoneHelper.ParseDate(req.ScheduleDate, "schedule_date")
                : schedule.ScheduleDate);

        var time = TimezoneHelper.ParseTime(req.StartTime, "start_time");
        var startsAtUtc = TimezoneHelper.LocalToUtc(date, time, req.Timezone);

        schedule.Title = req.Title.Trim();
        schedule.Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim();
        schedule.ScheduleDate = date;
        schedule.StartsAt = startsAtUtc;
        schedule.Timezone = req.Timezone.Trim();
        schedule.DurationMinutes = req.DurationMinutes;
        schedule.Location = string.IsNullOrWhiteSpace(req.Location) ? null : req.Location.Trim();
        schedule.Latitude = req.Latitude;
        schedule.Longitude = req.Longitude;
        schedule.DistanceKm = req.DistanceKm;
        schedule.Difficulty = NormalizeDifficulty(req.Difficulty);
        schedule.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);
        return schedule;
    }

    public async Task<RunningSchedule> CancelAsync(User actor, long scheduleId, CancellationToken ct = default)
    {
        var schedule = await db.RunningSchedules
            .Include(s => s.Community)
            .FirstOrDefaultAsync(s => s.Id == scheduleId, ct)
            ?? throw new NotFoundException("Running schedule not found.");

        if (!auth.CanManageCommunityContent(actor, schedule.CommunityId))
        {
            throw new ForbiddenException("You do not have permission to cancel this schedule.");
        }

        if (!schedule.CanBeCancelled())
        {
            throw new DomainException("Only scheduled activities can be cancelled.", "status");
        }

        schedule.Status = RunningScheduleStatus.Cancelled;
        schedule.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return schedule;
    }

    public async Task<RunningSchedule> CompleteAsync(User actor, long scheduleId, CancellationToken ct = default)
    {
        var schedule = await db.RunningSchedules
            .Include(s => s.Community)
            .FirstOrDefaultAsync(s => s.Id == scheduleId, ct)
            ?? throw new NotFoundException("Running schedule not found.");

        if (!auth.CanManageCommunityContent(actor, schedule.CommunityId))
        {
            throw new ForbiddenException("You do not have permission to complete this schedule.");
        }

        if (!schedule.CanBeCompleted())
        {
            throw new DomainException("Only scheduled activities can be marked completed.", "status");
        }

        schedule.Status = RunningScheduleStatus.Completed;
        schedule.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return schedule;
    }

    public async Task DeleteSafelyAsync(User actor, long scheduleId, CancellationToken ct = default)
    {
        var schedule = await db.RunningSchedules.FirstOrDefaultAsync(s => s.Id == scheduleId, ct)
            ?? throw new NotFoundException("Running schedule not found.");

        if (!auth.CanManageCommunityContent(actor, schedule.CommunityId))
        {
            throw new ForbiddenException("You do not have permission to delete this schedule.");
        }

        if (!schedule.CanBeDeleted(DateTime.UtcNow))
        {
            throw new DomainException("Only future one-time scheduled activities can be deleted.", "schedule");
        }

        db.RunningSchedules.Remove(schedule);
        await db.SaveChangesAsync(ct);
    }

    private static void ValidateOptionalMetrics(int? durationMinutes, decimal? distanceKm, decimal? lat, decimal? lng)
    {
        if (durationMinutes is <= 0)
        {
            throw new DomainException("Duration must be greater than zero.", "duration_minutes");
        }
        if (distanceKm is <= 0)
        {
            throw new DomainException("Distance must be greater than zero.", "distance_km");
        }
        if (lat is < -90 or > 90)
        {
            throw new DomainException("Latitude must be between -90 and 90.", "latitude");
        }
        if (lng is < -180 or > 180)
        {
            throw new DomainException("Longitude must be between -180 and 180.", "longitude");
        }
    }

    private static string? NormalizeDifficulty(string? difficulty)
    {
        if (string.IsNullOrWhiteSpace(difficulty))
        {
            return null;
        }

        var normalized = difficulty.Trim().ToLowerInvariant();
        if (normalized is not ("beginner" or "intermediate" or "advanced"))
        {
            throw new DomainException("Difficulty must be beginner, intermediate, or advanced.", "difficulty");
        }

        return normalized;
    }
}
