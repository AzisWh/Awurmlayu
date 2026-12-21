using Awurun.Api.Data;
using Awurun.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Awurun.Api.Services;

public class OccurrenceGenerationService(AppDbContext db, IConfiguration config)
{
    public async Task<int> GenerateForTemplateAsync(
        RecurringSchedule template,
        int? horizonDays = null,
        CancellationToken ct = default)
    {
        if (!template.IsActive)
        {
            return 0;
        }

        var days = Math.Max(1, horizonDays ?? config.GetValue<int?>("Schedules:GenerationHorizonDays") ?? 30);
        var today = TimezoneHelper.TodayInTimezone(template.Timezone);
        var lastDay = today.AddDays(days - 1);
        var start = template.StartsOn > today ? template.StartsOn : today;
        var end = template.EndsOn.HasValue && template.EndsOn.Value < lastDay ? template.EndsOn.Value : lastDay;

        if (start > end)
        {
            return 0;
        }

        var existingDates = await db.RunningSchedules
            .Where(s => s.RecurringScheduleId == template.Id && s.ScheduleDate >= start && s.ScheduleDate <= end)
            .Select(s => s.ScheduleDate)
            .ToHashSetAsync(ct);

        var weekdays = template.GetWeekdays() ?? [];
        var toInsert = new List<RunningSchedule>();

        for (var date = start; date <= end; date = date.AddDays(1))
        {
            if (existingDates.Contains(date) || !Matches(template, weekdays, date))
            {
                continue;
            }

            toInsert.Add(new RunningSchedule
            {
                CommunityId = template.CommunityId,
                RecurringScheduleId = template.Id,
                Title = template.Title,
                Description = template.Description,
                ScheduleDate = date,
                StartsAt = TimezoneHelper.LocalToUtc(date, template.StartTime, template.Timezone),
                Timezone = template.Timezone,
                DurationMinutes = template.DurationMinutes,
                Location = template.Location,
                Latitude = template.Latitude,
                Longitude = template.Longitude,
                DistanceKm = template.DistanceKm,
                Difficulty = template.Difficulty,
                Status = RunningScheduleStatus.Scheduled,
                CreatedBy = template.CreatedBy,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            });
        }

        if (toInsert.Count == 0)
        {
            return 0;
        }

        db.RunningSchedules.AddRange(toInsert);
        await db.SaveChangesAsync(ct);
        return toInsert.Count;
    }

    public async Task<int> GenerateAllActiveAsync(int? horizonDays = null, CancellationToken ct = default)
    {
        var activeTemplates = await db.RecurringSchedules
            .Where(r => r.IsActive)
            .ToListAsync(ct);

        var total = 0;
        foreach (var template in activeTemplates)
        {
            total += await GenerateForTemplateAsync(template, horizonDays, ct);
        }

        return total;
    }

    private static bool Matches(RecurringSchedule template, int[] weekdays, DateOnly date) => template.Frequency switch
    {
        RecurrenceFrequency.Daily => true,
        RecurrenceFrequency.Weekly => weekdays.Contains(TimezoneHelper.IsoWeekday(date)),
        RecurrenceFrequency.Monthly => template.DayOfMonth == date.Day,
        _ => false
    };
}
