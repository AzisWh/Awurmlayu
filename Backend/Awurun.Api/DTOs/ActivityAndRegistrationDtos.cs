using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;

namespace Awurun.Api.DTOs;

public record EventRegistrationUserDto(long Id, string Name, string Email);

public record EventRegistrationRowDto(
    long Id,
    long EventId,
    long UserId,
    EventRegistrationUserDto User,
    string Status,
    DateTime RegisteredAt,
    DateTime? CancelledAt,
    bool IsCheckedIn,
    DateTime? CheckedInAt,
    string? CheckedInByName,
    string? AttendanceNotes
);

public record EventRegistrationsPayload(
    long EventId,
    string EventTitle,
    string EventStatus,
    int? Capacity,
    int RegisteredCount,
    int CheckedInCount,
    IReadOnlyList<EventRegistrationRowDto> Registrations
);

public record CheckInRequest(
    [Required] long UserId,
    [MaxLength(500)] string? Notes = null
);

public record CreateActivityRequest(
    [Required, MaxLength(255)] string Title,
    [MaxLength(2000)] string? Notes,
    string? Source,
    double? DistanceMeters,
    [Required] int MovingTimeSeconds,
    int? ElapsedTimeSeconds,
    double? ElevationGainMeters,
    [Required] string StartsAt, // ISO-8601 UTC or local
    string? Timezone,
    double[][]? RoutePoints, // [[lat, lng], ...]
    long? CommunityId,
    long? RunningScheduleId,
    long? EventId,
    string? RunMode = null,
    string? RankedTier = null,
    long? RecommendedRouteId = null
);

public class ImportGpxFormRequest
{
    [Required, FromForm(Name = "file")] public IFormFile File { get; set; } = null!;
    [FromForm(Name = "title")] public string? Title { get; set; }
    [FromForm(Name = "notes")] public string? Notes { get; set; }
    [FromForm(Name = "timezone")] public string? Timezone { get; set; }
    [FromForm(Name = "community_id")] public long? CommunityId { get; set; }
    [FromForm(Name = "running_schedule_id")] public long? RunningScheduleId { get; set; }
    [FromForm(Name = "event_id")] public long? EventId { get; set; }
    [FromForm(Name = "run_mode")] public string? RunMode { get; set; }
    [FromForm(Name = "ranked_tier")] public string? RankedTier { get; set; }
    [FromForm(Name = "recommended_route_id")] public long? RecommendedRouteId { get; set; }
}

public record LinkActivityRequest(
    long? CommunityId,
    long? RunningScheduleId,
    long? EventId
);

public record RunningActivityDto(
    long Id,
    long UserId,
    long? CommunityId,
    string? CommunityName,
    long? RunningScheduleId,
    string? RunningScheduleTitle,
    long? EventId,
    string? EventTitle,
    string Title,
    string? Notes,
    string Source,
    double DistanceMeters,
    double DistanceKm,
    int MovingTimeSeconds,
    int ElapsedTimeSeconds,
    double? AveragePaceSecPerKm,
    double? ElevationGainMeters,
    string StartsAt,
    string Timezone,
    int RoutePointsCount,
    double[][]? RoutePoints,
    DateTime CreatedAt,
    string RunMode = "classic",
    string? RankedTier = null,
    long? RecommendedRouteId = null,
    string? RecommendedRouteName = null,
    bool RankedCompleted = false,
    int XpEarned = 0,
    double? RouteMatchPercent = null,
    RankedEvaluationResultDto? RankedResult = null,
    KalcerResultDto? Kalcer = null,
    int KalcerCheckCount = 0
);

public record LeaderboardEntryDto(
    int Rank,
    long UserId,
    string UserName,
    int ActivitiesCount,
    double TotalDistanceMeters,
    double TotalDistanceKm,
    int TotalMovingTimeSeconds,
    double? AveragePaceSecPerKm
);

public record CommunityLeaderboardPayload(
    long CommunityId,
    string CommunityName,
    string Period,
    IReadOnlyList<LeaderboardEntryDto> Entries
);
