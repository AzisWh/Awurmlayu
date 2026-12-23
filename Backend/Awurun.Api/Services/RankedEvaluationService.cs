using Awurun.Api.Data;
using Awurun.Api.DTOs;
using Awurun.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Awurun.Api.Services;

public class RankedEvaluationService(AppDbContext db)
{
    public const int PaceWilliUnlockLevel = 5;
    private const double AntiCheatMinPaceSecPerKm = 165.0; // 2:45 /km
    private const double CuratedDistanceThresholdRatio = 0.90;
    private const double CuratedCheckpointMatchThresholdPercent = 75.0;
    private const double CuratedCheckpointToleranceMeters = 80.0;
    private const int CuratedCheckpointSampleCount = 18;
    private const int MaxElevationBonusXp = 300;

    public static int GetMinXpForLevel(int level)
    {
        if (level <= 1)
        {
            return 0;
        }

        // Lv 1: 0, Lv 2: 150, Lv 3: 400, Lv 4: 750, Lv 5: 1200, Lv 6: 1750, ...
        // Step from L -> L+1 is 150 + (L - 1) * 100
        var xp = 0;
        for (var l = 1; l < level; l++)
        {
            xp += 150 + (l - 1) * 100;
        }
        return xp;
    }

    public static int CalculateLevel(int totalXp)
    {
        var level = 1;
        while (totalXp >= GetMinXpForLevel(level + 1))
        {
            level++;
        }
        return level;
    }

    public static string GetAthleteTitle(int level) => level switch
    {
        <= 1 => "Rookie",
        2 => "Strider",
        3 => "Cruiser",
        4 => "Tempo",
        5 => "Pacer",
        6 or 7 => "Endurer",
        8 or 9 => "Vanguard",
        _ => "Legend"
    };

    public static int GetBaseXp(RankedTier tier, bool isCuratedRoute) => (tier, isCuratedRoute) switch
    {
        (RankedTier.Beginner, true) => 100,
        (RankedTier.Beginner, false) => 80,
        (RankedTier.Medium, true) => 220,
        (RankedTier.Medium, false) => 180,
        (RankedTier.Hard, true) => 400,
        (RankedTier.Hard, false) => 320,
        (RankedTier.PaceWilli, true) => 800,
        (RankedTier.PaceWilli, false) => 700,
        _ => 80
    };

    public static double GetOwnRouteMinDistanceMeters(RankedTier tier) => tier switch
    {
        RankedTier.Beginner => 3000.0,
        RankedTier.Medium => 6000.0,
        RankedTier.Hard => 10000.0,
        RankedTier.PaceWilli => 15000.0,
        _ => 3000.0
    };

    public async Task<UserRankedProfile> GetOrCreateProfileAsync(long userId, CancellationToken ct = default)
    {
        var profile = await db.UserRankedProfiles.FirstOrDefaultAsync(p => p.UserId == userId, ct);
        if (profile is not null)
        {
            return profile;
        }

        profile = new UserRankedProfile
        {
            UserId = userId,
            TotalXp = 0,
            CurrentLevel = 1,
            CompletedRankedRuns = 0,
            CompletedCuratedRoutesCount = 0,
            HardRunsCompleted = 0,
            PaceWilliUnlocked = false,
            UpdatedAt = DateTime.UtcNow
        };
        db.UserRankedProfiles.Add(profile);
        await db.SaveChangesAsync(ct);
        return profile;
    }

    public async Task<RankedProfileDto> GetProfileDtoAsync(long userId, CancellationToken ct = default)
    {
        var profile = await GetOrCreateProfileAsync(userId, ct);
        var totalCuratedRoutes = await db.RecommendedRoutes.CountAsync(r => r.IsActive, ct);
        var badges = await db.UserBadges
            .Where(b => b.UserId == userId)
            .OrderByDescending(b => b.EarnedAt)
            .Select(b => new UserBadgeDto(
                b.BadgeCode,
                b.BadgeName,
                b.Tier.HasValue ? b.Tier.Value.ToApiValue() : null,
                b.EarnedAt,
                b.ActivityId))
            .ToListAsync(ct);

        var currentLevelMinXp = GetMinXpForLevel(profile.CurrentLevel);
        var nextLevelXp = GetMinXpForLevel(profile.CurrentLevel + 1);
        var xpIntoLevel = Math.Max(0, profile.TotalXp - currentLevelMinXp);
        var levelSpan = Math.Max(1, nextLevelXp - currentLevelMinXp);
        var xpNeeded = Math.Max(0, nextLevelXp - profile.TotalXp);
        var progressPercent = Math.Round(Math.Clamp(xpIntoLevel * 100.0 / levelSpan, 0, 100), 1);

        return new RankedProfileDto(
            profile.UserId,
            profile.TotalXp,
            profile.CurrentLevel,
            GetAthleteTitle(profile.CurrentLevel),
            currentLevelMinXp,
            nextLevelXp,
            xpIntoLevel,
            xpNeeded,
            progressPercent,
            profile.CompletedRankedRuns,
            profile.CompletedCuratedRoutesCount,
            totalCuratedRoutes,
            profile.HardRunsCompleted,
            profile.PaceWilliUnlocked,
            "Complete 1 Hard Ranked run or reach Level 5 (1,200 XP) to unlock Pace Willi.",
            badges);
    }

    public async Task<IReadOnlyList<RecommendedRouteSummaryDto>> ListRoutesAsync(
        long userId,
        RankedTier? filterTier,
        CancellationToken ct = default)
    {
        var profile = await GetOrCreateProfileAsync(userId, ct);
        var completedRouteIds = await db.RunningActivities
            .Where(a => a.UserId == userId && a.RankedCompleted && a.RecommendedRouteId.HasValue)
            .Select(a => a.RecommendedRouteId!.Value)
            .Distinct()
            .ToHashSetAsync(ct);

        var query = db.RecommendedRoutes.Where(r => r.IsActive);
        if (filterTier.HasValue)
        {
            query = query.Where(r => r.Tier == filterTier.Value);
        }

        var routes = await query
            .OrderBy(r => r.Id)
            .ToListAsync(ct);

        return routes
            .OrderBy(r => (int)r.Tier)
            .ThenBy(r => r.DistanceMeters)
            .Select(r => new RecommendedRouteSummaryDto(
                r.Id,
                r.Slug,
                r.Name,
                r.City,
                r.Tier.ToApiValue(),
                r.Description,
                r.StartLocationName,
                r.StartLat,
                r.StartLng,
                r.DistanceMeters,
                Math.Round(r.DistanceMeters / 1000.0, 2),
                r.EstimatedElevationMeters,
                r.TargetPaceSecPerKm,
                r.XpReward,
                r.GetThumbnailPoints(),
                completedRouteIds.Contains(r.Id),
                r.Tier == RankedTier.PaceWilli && !profile.PaceWilliUnlocked))
            .ToList();
    }

    public async Task<RecommendedRouteDetailDto> GetRouteDetailAsync(
        long userId,
        long routeId,
        CancellationToken ct = default)
    {
        var route = await db.RecommendedRoutes.FirstOrDefaultAsync(r => r.Id == routeId && r.IsActive, ct)
            ?? throw new NotFoundException("Recommended route not found.");

        var profile = await GetOrCreateProfileAsync(userId, ct);
        var isCompleted = await db.RunningActivities.AnyAsync(
            a => a.UserId == userId && a.RankedCompleted && a.RecommendedRouteId == route.Id,
            ct);

        return new RecommendedRouteDetailDto(
            route.Id,
            route.Slug,
            route.Name,
            route.City,
            route.Tier.ToApiValue(),
            route.Description,
            route.StartLocationName,
            route.StartLat,
            route.StartLng,
            route.DistanceMeters,
            Math.Round(route.DistanceMeters / 1000.0, 2),
            route.EstimatedElevationMeters,
            route.TargetPaceSecPerKm,
            route.XpReward,
            route.GetRoutePoints(),
            route.GetThumbnailPoints(),
            isCompleted,
            route.Tier == RankedTier.PaceWilli && !profile.PaceWilliUnlocked);
    }

    public async Task<RankedEvaluationResultDto?> EvaluateAndApplyAsync(
        RunningActivity activity,
        RecommendedRoute? route,
        double[][] userPoints,
        CancellationToken ct = default)
    {
        if (activity.RunMode != RunMode.Ranked)
        {
            activity.RankedCompleted = false;
            activity.XpEarned = 0;
            activity.RouteMatchPercent = null;
            return null;
        }

        var profile = await GetOrCreateProfileAsync(activity.UserId, ct);
        var prevLevel = profile.CurrentLevel;
        var prevPaceWilliUnlocked = profile.PaceWilliUnlocked;
        var tier = route?.Tier ?? activity.RankedTier ?? RankedTier.Beginner;
        activity.RankedTier = tier;

        // Rule 1: Manual activities never earn Ranked XP
        if (activity.Source == ActivitySource.Manual)
        {
            return BuildUnrankedResult(
                activity, route, profile, prevLevel,
                "Manual runs do not award Ranked XP. Record with GPS or import a GPX track.",
                null);
        }

        // Rule 2: Pace anti-cheat (< 2:45/km)
        if (activity.AveragePaceSecPerKm.HasValue && activity.AveragePaceSecPerKm.Value < AntiCheatMinPaceSecPerKm)
        {
            return BuildUnrankedResult(
                activity, route, profile, prevLevel,
                "Average pace faster than 2:45/km is excluded from Ranked XP. Activity saved as unranked.",
                null);
        }

        // Rule 3: Pace Willi lock check
        if (tier == RankedTier.PaceWilli && !profile.PaceWilliUnlocked)
        {
            return BuildUnrankedResult(
                activity, route, profile, prevLevel,
                "Pace Willi tier is locked. Complete 1 Hard Ranked run or reach Level 5 (1,200 XP) first.",
                null);
        }

        // Rule 4: Validate Curated Route OR Own Route (KM) completion
        double? routeMatchPercent = null;
        var completed = false;
        var reason = string.Empty;

        if (route is not null)
        {
            var routePoints = route.GetRoutePoints();
            routeMatchPercent = Math.Round(CalculateRouteMatchPercent(routePoints, userPoints), 1);
            var minDistance = route.DistanceMeters * CuratedDistanceThresholdRatio;

            if (activity.DistanceMeters < minDistance)
            {
                reason = $"Covered {activity.DistanceMeters / 1000.0:0.00} km of {route.DistanceMeters / 1000.0:0.00} km (need at least {minDistance / 1000.0:0.00} km). Activity saved as unranked.";
            }
            else if (routeMatchPercent < CuratedCheckpointMatchThresholdPercent)
            {
                reason = $"Route match was {routeMatchPercent:0.0}% (need at least {CuratedCheckpointMatchThresholdPercent:0}% along the track). Activity saved as unranked.";
            }
            else
            {
                completed = true;
                reason = $"Cleared {route.Name} ({routeMatchPercent:0.0}% track match)!";
            }
        }
        else
        {
            var minDistance = GetOwnRouteMinDistanceMeters(tier);
            if (activity.DistanceMeters < minDistance)
            {
                reason = $"Covered {activity.DistanceMeters / 1000.0:0.00} km (need at least {minDistance / 1000.0:0.0} km for {FormatTierName(tier)}). Activity saved as unranked.";
            }
            else if (tier == RankedTier.PaceWilli)
            {
                var paceOk = activity.AveragePaceSecPerKm.HasValue && activity.AveragePaceSecPerKm.Value <= 315.0;
                var elevOk = (activity.ElevationGainMeters ?? 0) >= 300.0;
                var hmOk = activity.DistanceMeters >= 21100.0;

                if (paceOk || elevOk || hmOk)
                {
                    completed = true;
                    reason = hmOk
                        ? "Pace Willi Half-Marathon challenge conquered!"
                        : (elevOk
                            ? "Pace Willi Climb Boss challenge conquered!"
                            : "Pace Willi Speed Boss challenge conquered!");
                }
                else
                {
                    reason = "Pace Willi Own Route needs >= 15 km AND (<= 5:15/km avg pace, >= 300m elevation gain, or >= 21.1 km). Activity saved as unranked.";
                }
            }
            else
            {
                completed = true;
                reason = $"{FormatTierName(tier)} Own Route challenge completed!";
            }
        }

        activity.RouteMatchPercent = routeMatchPercent;

        if (!completed)
        {
            return BuildUnrankedResult(activity, route, profile, prevLevel, reason, routeMatchPercent);
        }

        // Rule 5: Compute exact XP breakdown
        var isCurated = route is not null;
        var baseXp = GetBaseXp(tier, isCurated);
        var distanceBonusXp = (int)Math.Floor((activity.DistanceMeters / 1000.0) * 10.0);
        var elevationBonusXp = Math.Min(MaxElevationBonusXp, (int)Math.Floor(Math.Max(0, activity.ElevationGainMeters ?? 0) / 5.0));

        var firstClearBonusXp = 0;
        var isFirstClearOfCuratedRoute = false;
        if (route is not null)
        {
            var alreadyCleared = await db.RunningActivities.AnyAsync(
                a => a.UserId == activity.UserId
                     && a.Id != activity.Id
                     && a.RankedCompleted
                     && a.RecommendedRouteId == route.Id,
                ct);

            if (!alreadyCleared)
            {
                isFirstClearOfCuratedRoute = true;
                firstClearBonusXp = (int)Math.Round(baseXp * 0.5);
            }
        }

        var totalEarned = baseXp + distanceBonusXp + elevationBonusXp + firstClearBonusXp;

        activity.RankedCompleted = true;
        activity.XpEarned = totalEarned;

        // Update UserRankedProfile
        profile.TotalXp += totalEarned;
        profile.CurrentLevel = CalculateLevel(profile.TotalXp);
        profile.CompletedRankedRuns += 1;
        if (isFirstClearOfCuratedRoute)
        {
            profile.CompletedCuratedRoutesCount += 1;
        }
        if (tier == RankedTier.Hard)
        {
            profile.HardRunsCompleted += 1;
        }
        if (profile.HardRunsCompleted >= 1 || profile.CurrentLevel >= PaceWilliUnlockLevel)
        {
            profile.PaceWilliUnlocked = true;
        }
        profile.UpdatedAt = DateTime.UtcNow;

        // Award new badges
        var newlyEarned = await AwardBadgesAsync(activity, route, tier, profile, ct);
        await db.SaveChangesAsync(ct);

        return new RankedEvaluationResultDto(
            RunMode.Ranked.ToApiValue(),
            tier.ToApiValue(),
            route?.Id,
            route?.Name,
            true,
            reason,
            totalEarned,
            baseXp,
            distanceBonusXp,
            elevationBonusXp,
            firstClearBonusXp,
            routeMatchPercent,
            prevLevel,
            profile.CurrentLevel,
            profile.CurrentLevel > prevLevel,
            GetAthleteTitle(profile.CurrentLevel),
            profile.TotalXp,
            profile.PaceWilliUnlocked,
            !prevPaceWilliUnlocked && profile.PaceWilliUnlocked,
            newlyEarned);
    }

    public async Task RecalculateUserProfileAsync(long userId, CancellationToken ct = default)
    {
        var profile = await GetOrCreateProfileAsync(userId, ct);

        var completedRuns = await db.RunningActivities
            .Where(a => a.UserId == userId && a.RunMode == RunMode.Ranked && a.RankedCompleted)
            .ToListAsync(ct);

        var totalXp = completedRuns.Sum(a => a.XpEarned);
        var currentLevel = CalculateLevel(totalXp);
        var hardRuns = completedRuns.Count(a => a.RankedTier == RankedTier.Hard);
        var distinctCuratedIds = completedRuns
            .Where(a => a.RecommendedRouteId.HasValue)
            .Select(a => a.RecommendedRouteId!.Value)
            .Distinct()
            .ToHashSet();

        profile.TotalXp = totalXp;
        profile.CurrentLevel = currentLevel;
        profile.CompletedRankedRuns = completedRuns.Count;
        profile.CompletedCuratedRoutesCount = distinctCuratedIds.Count;
        profile.HardRunsCompleted = hardRuns;
        profile.PaceWilliUnlocked = hardRuns >= 1 || currentLevel >= PaceWilliUnlockLevel;
        profile.UpdatedAt = DateTime.UtcNow;

        // Remove badges whose qualifying runs no longer exist
        var completedTiers = completedRuns
            .Where(a => a.RankedTier.HasValue)
            .Select(a => a.RankedTier!.Value)
            .ToHashSet();

        var completedSlugs = await db.RecommendedRoutes
            .Where(r => distinctCuratedIds.Contains(r.Id))
            .Select(r => r.Slug)
            .ToHashSetAsync(ct);

        var totalActiveRoutes = await db.RecommendedRoutes.CountAsync(r => r.IsActive, ct);

        var existingBadges = await db.UserBadges
            .Where(b => b.UserId == userId)
            .ToListAsync(ct);

        foreach (var badge in existingBadges)
        {
            var keep = badge.BadgeCode switch
            {
                "tier_beginner" => completedTiers.Contains(RankedTier.Beginner),
                "tier_medium" => completedTiers.Contains(RankedTier.Medium),
                "tier_hard" => completedTiers.Contains(RankedTier.Hard),
                "boss_pace_willi" => completedTiers.Contains(RankedTier.PaceWilli),
                "semarang_all_routes" => totalActiveRoutes > 0 && distinctCuratedIds.Count >= totalActiveRoutes,
                _ when badge.BadgeCode.StartsWith("route_", StringComparison.Ordinal) =>
                    completedSlugs.Contains(badge.BadgeCode["route_".Length..]),
                _ => true
            };

            if (!keep)
            {
                db.UserBadges.Remove(badge);
            }
        }

        await db.SaveChangesAsync(ct);
    }

    private async Task<List<UserBadgeDto>> AwardBadgesAsync(
        RunningActivity activity,
        RecommendedRoute? route,
        RankedTier tier,
        UserRankedProfile profile,
        CancellationToken ct)
    {
        var existingCodes = await db.UserBadges
            .Where(b => b.UserId == activity.UserId)
            .Select(b => b.BadgeCode)
            .ToHashSetAsync(ct);

        var candidates = new List<(string Code, string Name, RankedTier? Tier)>();

        var tierBadge = tier switch
        {
            RankedTier.Beginner => ("tier_beginner", "Beginner Finisher", (RankedTier?)RankedTier.Beginner),
            RankedTier.Medium => ("tier_medium", "Medium Pacer", (RankedTier?)RankedTier.Medium),
            RankedTier.Hard => ("tier_hard", "Hard Conqueror", (RankedTier?)RankedTier.Hard),
            RankedTier.PaceWilli => ("boss_pace_willi", "Pace Willi Slayer", (RankedTier?)RankedTier.PaceWilli),
            _ => ("tier_beginner", "Beginner Finisher", (RankedTier?)RankedTier.Beginner)
        };
        candidates.Add(tierBadge);

        if (route is not null)
        {
            candidates.Add(($"route_{route.Slug}", $"{route.Name} Finisher", route.Tier));

            var totalActiveRoutes = await db.RecommendedRoutes.CountAsync(r => r.IsActive, ct);
            if (totalActiveRoutes > 0 && profile.CompletedCuratedRoutesCount >= totalActiveRoutes)
            {
                candidates.Add(("semarang_all_routes", "Semarang Route Master", null));
            }
        }

        var newlyEarned = new List<UserBadgeDto>();
        foreach (var (code, name, badgeTier) in candidates)
        {
            if (existingCodes.Contains(code))
            {
                continue;
            }

            var badge = new UserBadge
            {
                UserId = activity.UserId,
                BadgeCode = code,
                BadgeName = name,
                Tier = badgeTier,
                EarnedAt = DateTime.UtcNow,
                ActivityId = activity.Id
            };
            db.UserBadges.Add(badge);
            existingCodes.Add(code);
            newlyEarned.Add(new UserBadgeDto(
                badge.BadgeCode,
                badge.BadgeName,
                badge.Tier?.ToApiValue(),
                badge.EarnedAt,
                badge.ActivityId));
        }

        return newlyEarned;
    }

    private static RankedEvaluationResultDto BuildUnrankedResult(
        RunningActivity activity,
        RecommendedRoute? route,
        UserRankedProfile profile,
        int prevLevel,
        string reason,
        double? routeMatchPercent)
    {
        activity.RankedCompleted = false;
        activity.XpEarned = 0;
        activity.RouteMatchPercent = routeMatchPercent;

        return new RankedEvaluationResultDto(
            RunMode.Ranked.ToApiValue(),
            activity.RankedTier?.ToApiValue(),
            route?.Id,
            route?.Name,
            false,
            reason,
            0,
            0,
            0,
            0,
            0,
            routeMatchPercent,
            prevLevel,
            profile.CurrentLevel,
            false,
            GetAthleteTitle(profile.CurrentLevel),
            profile.TotalXp,
            profile.PaceWilliUnlocked,
            false,
            []);
    }

    public static double CalculateRouteMatchPercent(double[][] routePoints, double[][] userPoints)
    {
        if (routePoints.Length == 0 || userPoints.Length == 0)
        {
            return 0.0;
        }

        var checkpoints = SampleCheckpoints(routePoints, CuratedCheckpointSampleCount);
        var matched = 0;

        foreach (var cp in checkpoints)
        {
            var isHit = false;
            foreach (var up in userPoints)
            {
                if (up.Length < 2)
                {
                    continue;
                }

                // Quick bounding-box prefilter (~111m per 0.001 deg)
                if (Math.Abs(up[0] - cp[0]) > 0.0012 || Math.Abs(up[1] - cp[1]) > 0.0012)
                {
                    continue;
                }

                var dist = RunningActivityService.HaversineMeters(cp[0], cp[1], up[0], up[1]);
                if (dist <= CuratedCheckpointToleranceMeters)
                {
                    isHit = true;
                    break;
                }
            }

            if (isHit)
            {
                matched++;
            }
        }

        return matched * 100.0 / checkpoints.Count;
    }

    private static List<double[]> SampleCheckpoints(double[][] points, int maxCount)
    {
        if (points.Length <= maxCount)
        {
            return [.. points];
        }

        var result = new List<double[]>(maxCount);
        var step = (points.Length - 1) / (double)(maxCount - 1);
        for (var i = 0; i < maxCount; i++)
        {
            var idx = Math.Min(points.Length - 1, (int)Math.Round(i * step));
            result.Add(points[idx]);
        }
        return result;
    }

    private static string FormatTierName(RankedTier tier) => tier switch
    {
        RankedTier.Beginner => "Beginner",
        RankedTier.Medium => "Medium",
        RankedTier.Hard => "Hard",
        RankedTier.PaceWilli => "Pace Willi",
        _ => "Beginner"
    };
}
