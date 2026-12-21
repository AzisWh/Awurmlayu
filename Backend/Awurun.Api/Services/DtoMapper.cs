using System.Globalization;
using Awurun.Api.DTOs;
using Awurun.Api.Models;

namespace Awurun.Api.Services;

public static class DtoMapper
{
    public static UserDto ToUserDto(User user, bool activeCommunitiesOnly = false)
    {
        var memberships = user.CommunityMemberships
            .Where(m => m.Community is not null)
            .Where(m => !activeCommunitiesOnly || !m.Community.IsArchived)
            .OrderBy(m => m.CommunityId)
            .Select(m => new CommunityMembershipSummaryDto(
                m.Id,
                m.CommunityId,
                m.Community.Name,
                m.Role.ToApiValue(),
                m.CreatedAt,
                new CommunityRefDto(m.Community.Id, m.Community.Name)))
            .ToList();

        return new UserDto(
            user.Id,
            user.Name,
            user.Email,
            user.Role.ToApiValue(),
            user.IsSuperAdmin,
            user.CanAccessAdminDashboard(),
            user.EmailVerifiedAt,
            user.CreatedAt,
            memberships);
    }

    public static ScheduleDto ToScheduleDto(RunningSchedule s, bool canManage)
    {
        var now = DateTime.UtcNow;
        var utcStarts = DateTime.SpecifyKind(s.StartsAt, DateTimeKind.Utc);
        return new ScheduleDto(
            s.Id,
            s.CommunityId,
            new CommunityRefDto(s.Community.Id, s.Community.Name),
            s.RecurringScheduleId,
            s.Title,
            s.Description,
            s.ScheduleDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            utcStarts.ToString("O", CultureInfo.InvariantCulture),
            TimezoneHelper.FormatUtcToLocalIso(utcStarts, s.Timezone),
            s.Timezone,
            s.DurationMinutes,
            s.Location,
            s.Latitude,
            s.Longitude,
            s.DistanceKm,
            s.Difficulty,
            s.Status.ToApiValue(),
            utcStarts >= now ? "upcoming" : "past",
            canManage && s.CanBeEdited(),
            canManage && s.CanBeCancelled(),
            canManage && s.CanBeCompleted(),
            canManage && s.CanBeDeleted(now));
    }

    public static RecurringScheduleDto ToRecurringScheduleDto(RecurringSchedule r) =>
        new(
            r.Id,
            r.CommunityId,
            new CommunityRefDto(r.Community.Id, r.Community.Name),
            r.Title,
            r.Description,
            r.StartTime.ToString("HH:mm", CultureInfo.InvariantCulture),
            r.DurationMinutes,
            r.Location,
            r.Latitude,
            r.Longitude,
            r.DistanceKm,
            r.Difficulty,
            r.Frequency.ToApiValue(),
            r.GetWeekdays(),
            r.DayOfMonth,
            r.StartsOn.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            r.EndsOn?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            r.Timezone,
            r.IsActive,
            r.CreatedAt);

    public static EventDto ToEventDto(Event e, bool canManage, bool hasPoster, string? posterUrl)
    {
        var startsUtc = DateTime.SpecifyKind(e.StartsAt, DateTimeKind.Utc);
        var endsUtc = DateTime.SpecifyKind(e.EndsAt, DateTimeKind.Utc);
        DateTime? regStartUtc = e.RegistrationStartsAt.HasValue ? DateTime.SpecifyKind(e.RegistrationStartsAt.Value, DateTimeKind.Utc) : null;
        DateTime? regEndUtc = e.RegistrationEndsAt.HasValue ? DateTime.SpecifyKind(e.RegistrationEndsAt.Value, DateTimeKind.Utc) : null;

        return new EventDto(
            e.Id,
            e.CommunityId,
            new CommunityRefDto(e.Community.Id, e.Community.Name),
            e.Title,
            e.Slug,
            e.Description,
            hasPoster ? posterUrl : null,
            e.LocationName,
            e.LocationAddress,
            e.Latitude,
            e.Longitude,
            startsUtc.ToString("O"),
            endsUtc.ToString("O"),
            TimezoneHelper.FormatUtcToLocalIso(startsUtc, e.Timezone),
            TimezoneHelper.FormatUtcToLocalIso(endsUtc, e.Timezone),
            e.Timezone,
            regStartUtc?.ToString("O"),
            regEndUtc?.ToString("O"),
            regStartUtc.HasValue ? TimezoneHelper.FormatUtcToLocalIso(regStartUtc.Value, e.Timezone) : null,
            regEndUtc.HasValue ? TimezoneHelper.FormatUtcToLocalIso(regEndUtc.Value, e.Timezone) : null,
            e.Capacity,
            e.Status.ToApiValue(),
            e.PublishedAt,
            e.CreatedAt,
            e.Creator is not null ? new CreatorRefDto(e.Creator.Id, e.Creator.Name) : null,
            canManage && e.CanBeEdited(),
            canManage && e.CanBePublished(),
            canManage && e.CanBeCancelled(),
            canManage && e.CanBeCompleted(),
            canManage && e.CanBeDeleted());
    }
}
