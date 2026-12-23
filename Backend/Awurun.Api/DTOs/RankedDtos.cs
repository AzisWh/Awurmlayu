namespace Awurun.Api.DTOs;

public record UserBadgeDto(
    string BadgeCode,
    string BadgeName,
    string? Tier,
    DateTime EarnedAt,
    long? ActivityId
);

public record RankedProfileDto(
    long UserId,
    int TotalXp,
    int CurrentLevel,
    string AthleteTitle,
    int CurrentLevelMinXp,
    int NextLevelXp,
    int XpIntoLevel,
    int XpNeededForNextLevel,
    double LevelProgressPercent,
    int CompletedRankedRuns,
    int CompletedCuratedRoutesCount,
    int TotalCuratedRoutesCount,
    int HardRunsCompleted,
    bool PaceWilliUnlocked,
    string PaceWilliUnlockRequirement,
    IReadOnlyList<UserBadgeDto> Badges
);

public record RecommendedRouteSummaryDto(
    long Id,
    string Slug,
    string Name,
    string City,
    string Tier,
    string Description,
    string StartLocationName,
    double StartLat,
    double StartLng,
    double DistanceMeters,
    double DistanceKm,
    int EstimatedElevationMeters,
    int? TargetPaceSecPerKm,
    int XpReward,
    double[][] ThumbnailPoints,
    bool IsCompleted,
    bool IsLocked
);

public record RecommendedRouteDetailDto(
    long Id,
    string Slug,
    string Name,
    string City,
    string Tier,
    string Description,
    string StartLocationName,
    double StartLat,
    double StartLng,
    double DistanceMeters,
    double DistanceKm,
    int EstimatedElevationMeters,
    int? TargetPaceSecPerKm,
    int XpReward,
    double[][] RoutePoints,
    double[][] ThumbnailPoints,
    bool IsCompleted,
    bool IsLocked
);

public record RankedEvaluationResultDto(
    string RunMode,
    string? RankedTier,
    long? RecommendedRouteId,
    string? RecommendedRouteName,
    bool RankedCompleted,
    string Reason,
    int XpEarned,
    int BaseXp,
    int DistanceBonusXp,
    int ElevationBonusXp,
    int FirstClearBonusXp,
    double? RouteMatchPercent,
    int PreviousLevel,
    int NewLevel,
    bool LeveledUp,
    string AthleteTitle,
    int TotalXp,
    bool PaceWilliUnlocked,
    bool PaceWilliJustUnlocked,
    IReadOnlyList<UserBadgeDto> NewlyEarnedBadges
);
