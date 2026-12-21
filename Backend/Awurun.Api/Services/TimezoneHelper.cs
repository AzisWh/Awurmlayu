using System.Globalization;

namespace Awurun.Api.Services;

public static class TimezoneHelper
{
    public static TimeZoneInfo ResolveTimezone(string timezone)
    {
        if (string.IsNullOrWhiteSpace(timezone))
        {
            throw new DomainException("The timezone field is required.", "timezone");
        }

        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById(timezone.Trim());
        }
        catch (Exception)
        {
            throw new DomainException("The timezone is invalid.", "timezone");
        }
    }

    public static bool IsValidTimezone(string? timezone)
    {
        if (string.IsNullOrWhiteSpace(timezone))
        {
            return false;
        }

        try
        {
            TimeZoneInfo.FindSystemTimeZoneById(timezone.Trim());
            return true;
        }
        catch
        {
            return false;
        }
    }

    public static DateTime LocalToUtc(DateOnly date, TimeOnly time, string timezone)
    {
        var tz = ResolveTimezone(timezone);
        var local = DateTime.SpecifyKind(date.ToDateTime(time), DateTimeKind.Unspecified);
        return TimeZoneInfo.ConvertTimeToUtc(local, tz);
    }

    public static DateTime ParseLocalDateTimeToUtc(string value, string timezone, string fieldName)
    {
        var tz = ResolveTimezone(timezone);
        string[] formats =
        [
            "yyyy-MM-ddTHH:mm",
            "yyyy-MM-ddTHH:mm:ss",
            "yyyy-MM-dd HH:mm",
            "yyyy-MM-dd HH:mm:ss"
        ];

        if (!DateTime.TryParseExact(value.Trim(), formats, CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsed)
            && !DateTime.TryParse(value.Trim(), CultureInfo.InvariantCulture, DateTimeStyles.None, out parsed))
        {
            throw new DomainException($"Invalid date/time format for {fieldName}.", fieldName);
        }

        var local = DateTime.SpecifyKind(parsed, DateTimeKind.Unspecified);
        return TimeZoneInfo.ConvertTimeToUtc(local, tz);
    }

    public static string FormatUtcToLocalIso(DateTime utcDateTime, string timezone)
    {
        var utc = DateTime.SpecifyKind(utcDateTime, DateTimeKind.Utc);
        var tz = IsValidTimezone(timezone) ? TimeZoneInfo.FindSystemTimeZoneById(timezone) : TimeZoneInfo.Utc;
        var local = TimeZoneInfo.ConvertTimeFromUtc(utc, tz);
        return local.ToString("yyyy-MM-ddTHH:mm", CultureInfo.InvariantCulture);
    }

    public static DateOnly TodayInTimezone(string timezone)
    {
        var tz = ResolveTimezone(timezone);
        var localNow = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, tz);
        return DateOnly.FromDateTime(localNow);
    }

    public static DateOnly ParseDate(string value, string fieldName)
    {
        if (!DateOnly.TryParseExact(value.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
        {
            throw new DomainException($"Invalid date format for {fieldName}. Expected YYYY-MM-DD.", fieldName);
        }

        return date;
    }

    public static TimeOnly ParseTime(string value, string fieldName)
    {
        string[] formats = ["HH:mm", "HH:mm:ss"];
        if (!TimeOnly.TryParseExact(value.Trim(), formats, CultureInfo.InvariantCulture, DateTimeStyles.None, out var time))
        {
            throw new DomainException($"Invalid time format for {fieldName}. Expected HH:mm.", fieldName);
        }

        return time;
    }

    public static int IsoWeekday(DateOnly date) => date.DayOfWeek == DayOfWeek.Sunday ? 7 : (int)date.DayOfWeek;
}
