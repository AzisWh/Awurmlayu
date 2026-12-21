using System.ComponentModel.DataAnnotations;

namespace Awurun.Api.DTOs;

public record CreateRecurringScheduleRequest(
    [Required] long CommunityId,
    [Required, MaxLength(255)] string Title,
    [MaxLength(5000)] string? Description,
    [Required] string StartTime, // HH:mm
    int? DurationMinutes,
    [MaxLength(255)] string? Location,
    decimal? Latitude,
    decimal? Longitude,
    decimal? DistanceKm,
    [MaxLength(20)] string? Difficulty,
    [Required] string Frequency, // daily | weekly | monthly
    int[]? Weekdays,             // ISO 1..7 (Mon..Sun) for weekly
    int? DayOfMonth,             // 1..31 for monthly
    [Required] string StartsOn,  // YYYY-MM-DD
    string? EndsOn,              // YYYY-MM-DD
    [Required, MaxLength(64)] string Timezone,
    bool IsActive = true
);

public record UpdateRecurringScheduleRequest(
    [Required, MaxLength(255)] string Title,
    [MaxLength(5000)] string? Description,
    [Required] string StartTime,
    int? DurationMinutes,
    [MaxLength(255)] string? Location,
    decimal? Latitude,
    decimal? Longitude,
    decimal? DistanceKm,
    [MaxLength(20)] string? Difficulty,
    [Required] string Frequency,
    int[]? Weekdays,
    int? DayOfMonth,
    [Required] string StartsOn,
    string? EndsOn,
    [Required, MaxLength(64)] string Timezone,
    bool IsActive = true
);

public record ToggleRecurringScheduleRequest(
    bool IsActive
);

public record RecurringScheduleDto(
    long Id,
    long CommunityId,
    CommunityRefDto Community,
    string Title,
    string? Description,
    string StartTime,
    int? DurationMinutes,
    string? Location,
    decimal? Latitude,
    decimal? Longitude,
    decimal? DistanceKm,
    string? Difficulty,
    string Frequency,
    int[]? Weekdays,
    int? DayOfMonth,
    string StartsOn,
    string? EndsOn,
    string Timezone,
    bool IsActive,
    DateTime CreatedAt
);

public record RecurringScheduleOccurrenceDto(
    long Id,
    string Title,
    string ScheduleDate,
    string StartsAt,
    string StartsAtLocal,
    string Status
);

public record RecurringScheduleDetailDto(
    RecurringScheduleDto Template,
    IReadOnlyList<RecurringScheduleOccurrenceDto> Occurrences,
    PaginationMeta OccurrencesMeta
);
