using System.ComponentModel.DataAnnotations;

namespace Awurun.Api.DTOs;

public record CreateScheduleRequest(
    [Required] long CommunityId,
    [Required, MaxLength(255)] string Title,
    [MaxLength(5000)] string? Description,
    [Required] string ScheduleDate, // YYYY-MM-DD
    [Required] string StartTime,    // HH:mm
    [Required, MaxLength(64)] string Timezone,
    int? DurationMinutes,
    [MaxLength(255)] string? Location,
    decimal? Latitude,
    decimal? Longitude,
    decimal? DistanceKm,
    [MaxLength(20)] string? Difficulty
);

public record UpdateScheduleRequest(
    [Required, MaxLength(255)] string Title,
    [MaxLength(5000)] string? Description,
    string? ScheduleDate, // ignored if recurring occurrence
    [Required] string StartTime,
    [Required, MaxLength(64)] string Timezone,
    int? DurationMinutes,
    [MaxLength(255)] string? Location,
    decimal? Latitude,
    decimal? Longitude,
    decimal? DistanceKm,
    [MaxLength(20)] string? Difficulty
);

public record ScheduleDto(
    long Id,
    long CommunityId,
    CommunityRefDto Community,
    long? RecurringScheduleId,
    string Title,
    string? Description,
    string ScheduleDate,
    string StartsAt,
    string StartsAtLocal,
    string Timezone,
    int? DurationMinutes,
    string? Location,
    decimal? Latitude,
    decimal? Longitude,
    decimal? DistanceKm,
    string? Difficulty,
    string Status,
    string Period,
    bool CanEdit,
    bool CanCancel,
    bool CanComplete,
    bool CanDelete
);
