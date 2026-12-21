using Awurun.Api.Data;
using Awurun.Api.DTOs;
using Awurun.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Awurun.Api.Services;

public class RecurringScheduleService(
    AppDbContext db,
    AuthorizationService auth,
    OccurrenceGenerationService generator)
{
    public async Task<(RecurringSchedule Template, int GeneratedCount)> CreateAsync(
        User actor,
        CreateRecurringScheduleRequest req,
        CancellationToken ct = default)
    {
        var community = await auth.GetManagedCommunityOrThrowAsync(actor, req.CommunityId, ct);
        var (frequency, weekdays, dayOfMonth, startTime, startsOn, endsOn, difficulty) = ValidateRule(
            req.Frequency,
            req.Weekdays,
            req.DayOfMonth,
            req.StartTime,
            req.StartsOn,
            req.EndsOn,
            req.Timezone,
            req.Difficulty);

        var template = new RecurringSchedule
        {
            CommunityId = community.Id,
            Title = req.Title.Trim(),
            Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim(),
            StartTime = startTime,
            DurationMinutes = req.DurationMinutes,
            Location = string.IsNullOrWhiteSpace(req.Location) ? null : req.Location.Trim(),
            Latitude = req.Latitude,
            Longitude = req.Longitude,
            DistanceKm = req.DistanceKm,
            Difficulty = difficulty,
            Frequency = frequency,
            DayOfMonth = dayOfMonth,
            StartsOn = startsOn,
            EndsOn = endsOn,
            Timezone = req.Timezone.Trim(),
            IsActive = req.IsActive,
            CreatedBy = actor.Id,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        template.SetWeekdays(weekdays);

        db.RecurringSchedules.Add(template);
        await db.SaveChangesAsync(ct);

        var generated = template.IsActive ? await generator.GenerateForTemplateAsync(template, ct: ct) : 0;
        template.Community = community;
        return (template, generated);
    }

    public async Task<(RecurringSchedule Template, int GeneratedCount)> UpdateAsync(
        User actor,
        long templateId,
        UpdateRecurringScheduleRequest req,
        CancellationToken ct = default)
    {
        var template = await db.RecurringSchedules
            .Include(r => r.Community)
            .FirstOrDefaultAsync(r => r.Id == templateId, ct)
            ?? throw new NotFoundException("Recurring schedule not found.");

        if (!auth.CanManageCommunityContent(actor, template.CommunityId))
        {
            throw new ForbiddenException("You do not have permission to update this recurring schedule.");
        }

        var (frequency, weekdays, dayOfMonth, startTime, startsOn, endsOn, difficulty) = ValidateRule(
            req.Frequency,
            req.Weekdays,
            req.DayOfMonth,
            req.StartTime,
            req.StartsOn,
            req.EndsOn,
            req.Timezone,
            req.Difficulty);

        template.Title = req.Title.Trim();
        template.Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim();
        template.StartTime = startTime;
        template.DurationMinutes = req.DurationMinutes;
        template.Location = string.IsNullOrWhiteSpace(req.Location) ? null : req.Location.Trim();
        template.Latitude = req.Latitude;
        template.Longitude = req.Longitude;
        template.DistanceKm = req.DistanceKm;
        template.Difficulty = difficulty;
        template.Frequency = frequency;
        template.SetWeekdays(weekdays);
        template.DayOfMonth = dayOfMonth;
        template.StartsOn = startsOn;
        template.EndsOn = endsOn;
        template.Timezone = req.Timezone.Trim();
        template.IsActive = req.IsActive;
        template.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        var generated = template.IsActive ? await generator.GenerateForTemplateAsync(template, ct: ct) : 0;
        return (template, generated);
    }

    public async Task<(RecurringSchedule Template, int GeneratedCount)> ToggleActiveAsync(
        User actor,
        long templateId,
        bool isActive,
        CancellationToken ct = default)
    {
        var template = await db.RecurringSchedules
            .Include(r => r.Community)
            .FirstOrDefaultAsync(r => r.Id == templateId, ct)
            ?? throw new NotFoundException("Recurring schedule not found.");

        if (!auth.CanManageCommunityContent(actor, template.CommunityId))
        {
            throw new ForbiddenException("You do not have permission to update this recurring schedule.");
        }

        template.IsActive = isActive;
        template.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);

        var generated = isActive ? await generator.GenerateForTemplateAsync(template, ct: ct) : 0;
        return (template, generated);
    }

    private static (
        RecurrenceFrequency Frequency,
        int[]? Weekdays,
        int? DayOfMonth,
        TimeOnly StartTime,
        DateOnly StartsOn,
        DateOnly? EndsOn,
        string? Difficulty) ValidateRule(
            string frequencyRaw,
            int[]? weekdaysRaw,
            int? dayOfMonthRaw,
            string startTimeRaw,
            string startsOnRaw,
            string? endsOnRaw,
            string timezone,
            string? difficultyRaw)
    {
        if (!EnumExtensions.TryParseFrequency(frequencyRaw, out var frequency))
        {
            throw new DomainException("Frequency must be daily, weekly, or monthly.", "frequency");
        }

        TimezoneHelper.ResolveTimezone(timezone);
        var startTime = TimezoneHelper.ParseTime(startTimeRaw, "start_time");
        var startsOn = TimezoneHelper.ParseDate(startsOnRaw, "starts_on");
        DateOnly? endsOn = string.IsNullOrWhiteSpace(endsOnRaw)
            ? null
            : TimezoneHelper.ParseDate(endsOnRaw, "ends_on");

        if (endsOn.HasValue && endsOn.Value < startsOn)
        {
            throw new DomainException("End date must be on or after start date.", "ends_on");
        }

        int[]? weekdays = null;
        int? dayOfMonth = null;

        if (frequency == RecurrenceFrequency.Weekly)
        {
            if (weekdaysRaw is null || weekdaysRaw.Length == 0 || weekdaysRaw.Any(d => d is < 1 or > 7))
            {
                throw new DomainException("Weekly schedules require at least one weekday between 1 (Mon) and 7 (Sun).", "weekdays");
            }
            weekdays = weekdaysRaw.Distinct().OrderBy(d => d).ToArray();
        }
        else if (frequency == RecurrenceFrequency.Monthly)
        {
            if (dayOfMonthRaw is null or < 1 or > 31)
            {
                throw new DomainException("Monthly schedules require a day of month between 1 and 31.", "day_of_month");
            }
            dayOfMonth = dayOfMonthRaw;
        }

        string? difficulty = null;
        if (!string.IsNullOrWhiteSpace(difficultyRaw))
        {
            difficulty = difficultyRaw.Trim().ToLowerInvariant();
            if (difficulty is not ("beginner" or "intermediate" or "advanced"))
            {
                throw new DomainException("Difficulty must be beginner, intermediate, or advanced.", "difficulty");
            }
        }

        return (frequency, weekdays, dayOfMonth, startTime, startsOn, endsOn, difficulty);
    }
}
