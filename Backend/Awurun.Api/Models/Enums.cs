namespace Awurun.Api.Models;

public enum UserRole
{
    SuperAdmin,
    Owner,
    Admin,
    Member
}

public enum CommunityRole
{
    Owner,
    Admin,
    Member
}

public enum RunningScheduleStatus
{
    Scheduled,
    Cancelled,
    Completed
}

public enum RecurrenceFrequency
{
    Daily,
    Weekly,
    Monthly
}

public enum EventStatus
{
    Draft,
    Published,
    Cancelled,
    Completed
}

public enum EventRegistrationStatus
{
    Registered,
    Cancelled
}

public enum ActivitySource
{
    Gps,
    Gpx,
    Manual
}

public enum RunMode
{
    Classic,
    Ranked
}

public enum RankedTier
{
    Beginner,
    Medium,
    Hard,
    PaceWilli
}

public static class EnumExtensions
{
    public static string ToApiValue(this UserRole role) => role switch
    {
        UserRole.SuperAdmin => "super_admin",
        UserRole.Owner => "owner",
        UserRole.Admin => "admin",
        UserRole.Member => "member",
        _ => "member"
    };

    public static bool TryParseUserRole(string? value, out UserRole role)
    {
        switch (value?.Trim().ToLowerInvariant())
        {
            case "super_admin":
            case "superadmin":
                role = UserRole.SuperAdmin;
                return true;
            case "owner":
                role = UserRole.Owner;
                return true;
            case "admin":
                role = UserRole.Admin;
                return true;
            case "member":
                role = UserRole.Member;
                return true;
            default:
                role = UserRole.Member;
                return false;
        }
    }

    public static string ToApiValue(this CommunityRole role) => role switch
    {
        CommunityRole.Owner => "owner",
        CommunityRole.Admin => "admin",
        CommunityRole.Member => "member",
        _ => "member"
    };

    public static bool TryParseCommunityRole(string? value, out CommunityRole role)
    {
        switch (value?.Trim().ToLowerInvariant())
        {
            case "owner":
                role = CommunityRole.Owner;
                return true;
            case "admin":
                role = CommunityRole.Admin;
                return true;
            case "member":
                role = CommunityRole.Member;
                return true;
            default:
                role = CommunityRole.Member;
                return false;
        }
    }

    public static string ToApiValue(this RunningScheduleStatus status) => status switch
    {
        RunningScheduleStatus.Scheduled => "scheduled",
        RunningScheduleStatus.Cancelled => "cancelled",
        RunningScheduleStatus.Completed => "completed",
        _ => "scheduled"
    };

    public static bool TryParseScheduleStatus(string? value, out RunningScheduleStatus status)
    {
        switch (value?.Trim().ToLowerInvariant())
        {
            case "scheduled":
                status = RunningScheduleStatus.Scheduled;
                return true;
            case "cancelled":
                status = RunningScheduleStatus.Cancelled;
                return true;
            case "completed":
                status = RunningScheduleStatus.Completed;
                return true;
            default:
                status = RunningScheduleStatus.Scheduled;
                return false;
        }
    }

    public static string ToApiValue(this RecurrenceFrequency freq) => freq switch
    {
        RecurrenceFrequency.Daily => "daily",
        RecurrenceFrequency.Weekly => "weekly",
        RecurrenceFrequency.Monthly => "monthly",
        _ => "weekly"
    };

    public static bool TryParseFrequency(string? value, out RecurrenceFrequency freq)
    {
        switch (value?.Trim().ToLowerInvariant())
        {
            case "daily":
                freq = RecurrenceFrequency.Daily;
                return true;
            case "weekly":
                freq = RecurrenceFrequency.Weekly;
                return true;
            case "monthly":
                freq = RecurrenceFrequency.Monthly;
                return true;
            default:
                freq = RecurrenceFrequency.Weekly;
                return false;
        }
    }

    public static string ToApiValue(this EventStatus status) => status switch
    {
        EventStatus.Draft => "draft",
        EventStatus.Published => "published",
        EventStatus.Cancelled => "cancelled",
        EventStatus.Completed => "completed",
        _ => "draft"
    };

    public static bool TryParseEventStatus(string? value, out EventStatus status)
    {
        switch (value?.Trim().ToLowerInvariant())
        {
            case "draft":
                status = EventStatus.Draft;
                return true;
            case "published":
                status = EventStatus.Published;
                return true;
            case "cancelled":
                status = EventStatus.Cancelled;
                return true;
            case "completed":
                status = EventStatus.Completed;
                return true;
            default:
                status = EventStatus.Draft;
                return false;
        }
    }

    public static string ToApiValue(this EventRegistrationStatus status) => status switch
    {
        EventRegistrationStatus.Registered => "registered",
        EventRegistrationStatus.Cancelled => "cancelled",
        _ => "registered"
    };

    public static bool TryParseRegistrationStatus(string? value, out EventRegistrationStatus status)
    {
        switch (value?.Trim().ToLowerInvariant())
        {
            case "registered":
                status = EventRegistrationStatus.Registered;
                return true;
            case "cancelled":
                status = EventRegistrationStatus.Cancelled;
                return true;
            default:
                status = EventRegistrationStatus.Registered;
                return false;
        }
    }

    public static string ToApiValue(this ActivitySource source) => source switch
    {
        ActivitySource.Gps => "gps",
        ActivitySource.Gpx => "gpx",
        ActivitySource.Manual => "manual",
        _ => "gps"
    };

    public static bool TryParseActivitySource(string? value, out ActivitySource source)
    {
        switch (value?.Trim().ToLowerInvariant())
        {
            case "gps":
                source = ActivitySource.Gps;
                return true;
            case "gpx":
                source = ActivitySource.Gpx;
                return true;
            case "manual":
                source = ActivitySource.Manual;
                return true;
            default:
                source = ActivitySource.Gps;
                return false;
        }
    }

    public static string ToApiValue(this RunMode mode) => mode switch
    {
        RunMode.Classic => "classic",
        RunMode.Ranked => "ranked",
        _ => "classic"
    };

    public static bool TryParseRunMode(string? value, out RunMode mode)
    {
        switch (value?.Trim().ToLowerInvariant())
        {
            case "classic":
                mode = RunMode.Classic;
                return true;
            case "ranked":
                mode = RunMode.Ranked;
                return true;
            default:
                mode = RunMode.Classic;
                return false;
        }
    }

    public static string ToApiValue(this RankedTier tier) => tier switch
    {
        RankedTier.Beginner => "beginner",
        RankedTier.Medium => "medium",
        RankedTier.Hard => "hard",
        RankedTier.PaceWilli => "pace_willi",
        _ => "beginner"
    };

    public static bool TryParseRankedTier(string? value, out RankedTier tier)
    {
        switch (value?.Trim().ToLowerInvariant())
        {
            case "beginner":
                tier = RankedTier.Beginner;
                return true;
            case "medium":
                tier = RankedTier.Medium;
                return true;
            case "hard":
                tier = RankedTier.Hard;
                return true;
            case "pace_willi":
            case "pacewilli":
                tier = RankedTier.PaceWilli;
                return true;
            default:
                tier = RankedTier.Beginner;
                return false;
        }
    }
}
