using System.Globalization;
using System.Xml.Linq;
using Awurun.Api.Data;
using Awurun.Api.DTOs;
using Awurun.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Awurun.Api.Services;

public class RunningActivityService(
    AppDbContext db,
    AuthorizationService auth,
    RankedEvaluationService rankedService)
{
    private const long MaxGpxBytes = 10 * 1024 * 1024; // 10 MB
    private const int MaxStoredPoints = 500;

    public async Task<(RunningActivity Activity, RankedEvaluationResultDto? RankedResult)> CreateAsync(
        User actor,
        CreateActivityRequest req,
        CancellationToken ct = default)
    {
        if (req.MovingTimeSeconds <= 0)
        {
            throw new DomainException("Moving time must be greater than zero seconds.", "moving_time_seconds");
        }

        var source = ActivitySource.Gps;
        if (!string.IsNullOrWhiteSpace(req.Source) && !EnumExtensions.TryParseActivitySource(req.Source, out source))
        {
            throw new DomainException("Source must be gps, gpx, or manual.", "source");
        }

        var (runMode, rankedTier, recommendedRoute) = await ResolveRankedInputsAsync(
            req.RunMode, req.RankedTier, req.RecommendedRouteId, ct);

        var timezone = string.IsNullOrWhiteSpace(req.Timezone) ? "UTC" : req.Timezone.Trim();
        TimezoneHelper.ResolveTimezone(timezone);

        if (!DateTimeOffset.TryParse(req.StartsAt, CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out var parsedStart))
        {
            throw new DomainException("Invalid starts_at timestamp. Provide ISO-8601 format.", "starts_at");
        }

        var points = SanitizeAndDownsample(req.RoutePoints);
        var distanceMeters = req.DistanceMeters ?? CalculateTotalDistanceMeters(points);
        if (distanceMeters <= 0)
        {
            throw new DomainException("Distance must be greater than zero meters (or include valid route_points).", "distance_meters");
        }

        var elapsed = req.ElapsedTimeSeconds.HasValue && req.ElapsedTimeSeconds.Value >= req.MovingTimeSeconds
            ? req.ElapsedTimeSeconds.Value
            : req.MovingTimeSeconds;

        var (communityId, scheduleId, eventId) = await ResolveAndValidateLinksAsync(
            actor, req.CommunityId, req.RunningScheduleId, req.EventId, ct);

        var clampedElevation = ClampElevationGain(req.ElevationGainMeters, distanceMeters);

        var activity = new RunningActivity
        {
            UserId = actor.Id,
            CommunityId = communityId,
            RunningScheduleId = scheduleId,
            EventId = eventId,
            Title = req.Title.Trim(),
            Notes = string.IsNullOrWhiteSpace(req.Notes) ? null : req.Notes.Trim(),
            Source = source,
            DistanceMeters = Math.Round(distanceMeters, 2),
            MovingTimeSeconds = req.MovingTimeSeconds,
            ElapsedTimeSeconds = elapsed,
            AveragePaceSecPerKm = ComputePaceSecPerKm(distanceMeters, req.MovingTimeSeconds),
            ElevationGainMeters = clampedElevation,
            StartsAt = parsedStart.UtcDateTime,
            Timezone = timezone,
            RunMode = runMode,
            RankedTier = rankedTier,
            RecommendedRouteId = recommendedRoute?.Id,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        activity.SetRoutePoints(points);

        db.RunningActivities.Add(activity);
        await db.SaveChangesAsync(ct);

        var rankedResult = await rankedService.EvaluateAndApplyAsync(activity, recommendedRoute, points, ct);
        if (rankedResult is not null)
        {
            await db.SaveChangesAsync(ct);
        }

        var loaded = await LoadActivityWithNavAsync(activity.Id, ct);
        return (loaded, rankedResult);
    }

    public async Task<(RunningActivity Activity, RankedEvaluationResultDto? RankedResult)> ImportGpxAsync(
        User actor,
        ImportGpxFormRequest req,
        CancellationToken ct = default)
    {
        if (req.File is null || req.File.Length <= 0 || req.File.Length > MaxGpxBytes)
        {
            throw new DomainException("GPX file must be non-empty and up to 10 MB.", "file");
        }

        var ext = Path.GetExtension(req.File.FileName).ToLowerInvariant();
        if (ext != ".gpx")
        {
            throw new DomainException("Only .gpx files are supported for import.", "file");
        }

        var (runMode, rankedTier, recommendedRoute) = await ResolveRankedInputsAsync(
            req.RunMode, req.RankedTier, req.RecommendedRouteId, ct);

        XDocument doc;
        try
        {
            await using var stream = req.File.OpenReadStream();
            doc = await XDocument.LoadAsync(stream, LoadOptions.None, ct);
        }
        catch
        {
            throw new DomainException("The uploaded file is not valid GPX XML.", "file");
        }

        var trackPoints = doc.Descendants()
            .Where(e => e.Name.LocalName == "trkpt")
            .Select(pt =>
            {
                var latOk = double.TryParse(pt.Attribute("lat")?.Value, NumberStyles.Float, CultureInfo.InvariantCulture, out var lat);
                var lonOk = double.TryParse(pt.Attribute("lon")?.Value, NumberStyles.Float, CultureInfo.InvariantCulture, out var lon);
                if (!latOk || !lonOk || lat is < -90 or > 90 || lon is < -180 or > 180)
                {
                    return null;
                }

                var eleEl = pt.Elements().FirstOrDefault(c => c.Name.LocalName == "ele");
                double? ele = double.TryParse(eleEl?.Value, NumberStyles.Float, CultureInfo.InvariantCulture, out var parsedEle)
                    ? parsedEle
                    : null;

                var timeEl = pt.Elements().FirstOrDefault(c => c.Name.LocalName == "time");
                DateTime? timeUtc = DateTimeOffset.TryParse(timeEl?.Value, CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out var dto)
                    ? dto.UtcDateTime
                    : null;

                return new GpxPoint(lat, lon, ele, timeUtc);
            })
            .Where(p => p is not null)
            .Cast<GpxPoint>()
            .ToList();

        if (trackPoints.Count < 2)
        {
            throw new DomainException("GPX file must contain at least 2 valid trackpoints (<trkpt>).", "file");
        }

        var distanceMeters = 0.0;
        var movingSeconds = 0.0;

        for (var i = 1; i < trackPoints.Count; i++)
        {
            var prev = trackPoints[i - 1];
            var curr = trackPoints[i];

            var stepMeters = HaversineMeters(prev.Lat, prev.Lon, curr.Lat, curr.Lon);
            // Filter minor stationary GPS jitter (< 2m)
            if (stepMeters >= 2.0)
            {
                distanceMeters += stepMeters;
            }

            if (prev.TimeUtc.HasValue && curr.TimeUtc.HasValue)
            {
                var dt = (curr.TimeUtc.Value - prev.TimeUtc.Value).TotalSeconds;
                // Count as moving if reasonable interval (< 120s) and speed > 0.4 m/s
                if (dt is > 0 and <= 120 && stepMeters / dt >= 0.4)
                {
                    movingSeconds += dt;
                }
            }
        }

        var elevationGain = CalculateSmoothedElevationGain(trackPoints);

        if (distanceMeters <= 0)
        {
            throw new DomainException("GPX trackpoints produced zero measurable running distance.", "file");
        }

        var firstTime = trackPoints.FirstOrDefault(p => p.TimeUtc.HasValue)?.TimeUtc ?? DateTime.UtcNow;
        var lastTime = trackPoints.LastOrDefault(p => p.TimeUtc.HasValue)?.TimeUtc ?? firstTime;
        var elapsedSeconds = Math.Max(1, (int)Math.Round((lastTime - firstTime).TotalSeconds));
        var finalMovingSeconds = movingSeconds >= 1 ? (int)Math.Round(movingSeconds) : elapsedSeconds;

        var gpxTrackName = doc.Descendants()
            .FirstOrDefault(e => e.Name.LocalName == "trk")?
            .Elements()
            .FirstOrDefault(e => e.Name.LocalName == "name")?.Value?.Trim();

        var title = !string.IsNullOrWhiteSpace(req.Title)
            ? req.Title.Trim()
            : (!string.IsNullOrWhiteSpace(gpxTrackName) ? gpxTrackName : Path.GetFileNameWithoutExtension(req.File.FileName));

        var timezone = string.IsNullOrWhiteSpace(req.Timezone) ? "UTC" : req.Timezone.Trim();
        TimezoneHelper.ResolveTimezone(timezone);

        var (communityId, scheduleId, eventId) = await ResolveAndValidateLinksAsync(
            actor, req.CommunityId, req.RunningScheduleId, req.EventId, ct);

        var rawCoords = trackPoints.Select(p => new[] { p.Lat, p.Lon }).ToArray();
        var simplifiedCoords = SanitizeAndDownsample(rawCoords);
        var clampedElevation = ClampElevationGain(elevationGain > 0 ? elevationGain : null, distanceMeters);

        var activity = new RunningActivity
        {
            UserId = actor.Id,
            CommunityId = communityId,
            RunningScheduleId = scheduleId,
            EventId = eventId,
            Title = title,
            Notes = string.IsNullOrWhiteSpace(req.Notes) ? null : req.Notes.Trim(),
            Source = ActivitySource.Gpx,
            DistanceMeters = Math.Round(distanceMeters, 2),
            MovingTimeSeconds = finalMovingSeconds,
            ElapsedTimeSeconds = Math.Max(finalMovingSeconds, elapsedSeconds),
            AveragePaceSecPerKm = ComputePaceSecPerKm(distanceMeters, finalMovingSeconds),
            ElevationGainMeters = clampedElevation,
            StartsAt = firstTime,
            Timezone = timezone,
            RunMode = runMode,
            RankedTier = rankedTier,
            RecommendedRouteId = recommendedRoute?.Id,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        activity.SetRoutePoints(simplifiedCoords);

        db.RunningActivities.Add(activity);
        await db.SaveChangesAsync(ct);

        var rankedResult = await rankedService.EvaluateAndApplyAsync(activity, recommendedRoute, simplifiedCoords, ct);
        if (rankedResult is not null)
        {
            await db.SaveChangesAsync(ct);
        }

        var loaded = await LoadActivityWithNavAsync(activity.Id, ct);
        return (loaded, rankedResult);
    }

    public async Task<RunningActivity> LinkAsync(User actor, long activityId, LinkActivityRequest req, CancellationToken ct = default)
    {
        var activity = await db.RunningActivities.FirstOrDefaultAsync(a => a.Id == activityId, ct)
            ?? throw new NotFoundException("Running activity not found.");

        if (activity.UserId != actor.Id && !actor.IsSuperAdmin)
        {
            throw new ForbiddenException("You can only modify your own running activities.");
        }

        var (communityId, scheduleId, eventId) = await ResolveAndValidateLinksAsync(
            actor, req.CommunityId, req.RunningScheduleId, req.EventId, ct);

        activity.CommunityId = communityId;
        activity.RunningScheduleId = scheduleId;
        activity.EventId = eventId;
        activity.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);
        return await LoadActivityWithNavAsync(activity.Id, ct);
    }

    public async Task DeleteAsync(User actor, long activityId, CancellationToken ct = default)
    {
        var activity = await db.RunningActivities.FirstOrDefaultAsync(a => a.Id == activityId, ct)
            ?? throw new NotFoundException("Running activity not found.");

        if (activity.UserId != actor.Id && !actor.IsSuperAdmin)
        {
            throw new ForbiddenException("You can only delete your own running activities.");
        }

        var wasRankedCompleted = activity.RunMode == RunMode.Ranked && activity.RankedCompleted;
        var ownerUserId = activity.UserId;

        db.RunningActivities.Remove(activity);
        await db.SaveChangesAsync(ct);

        if (wasRankedCompleted)
        {
            await rankedService.RecalculateUserProfileAsync(ownerUserId, ct);
        }
    }

    public async Task<RunningActivity> LoadActivityWithNavAsync(long id, CancellationToken ct = default) =>
        await db.RunningActivities
            .Include(a => a.Community)
            .Include(a => a.RunningSchedule)
            .Include(a => a.Event)
            .Include(a => a.RecommendedRoute)
            .FirstAsync(a => a.Id == id, ct);

    private async Task<(RunMode Mode, RankedTier? Tier, RecommendedRoute? Route)> ResolveRankedInputsAsync(
        string? rawRunMode,
        string? rawTier,
        long? recommendedRouteId,
        CancellationToken ct)
    {
        var runMode = RunMode.Classic;
        if (!string.IsNullOrWhiteSpace(rawRunMode))
        {
            if (!EnumExtensions.TryParseRunMode(rawRunMode, out runMode))
            {
                throw new DomainException("run_mode must be classic or ranked.", "run_mode");
            }
        }

        if (runMode == RunMode.Classic)
        {
            return (RunMode.Classic, null, null);
        }

        RecommendedRoute? route = null;
        if (recommendedRouteId.HasValue)
        {
            route = await db.RecommendedRoutes.FirstOrDefaultAsync(r => r.Id == recommendedRouteId.Value && r.IsActive, ct)
                ?? throw new DomainException("The specified recommended route was not found.", "recommended_route_id");
        }

        RankedTier tier;
        if (!string.IsNullOrWhiteSpace(rawTier))
        {
            if (!EnumExtensions.TryParseRankedTier(rawTier, out tier))
            {
                throw new DomainException("ranked_tier must be beginner, medium, hard, or pace_willi.", "ranked_tier");
            }

            if (route is not null && route.Tier != tier)
            {
                tier = route.Tier;
            }
        }
        else if (route is not null)
        {
            tier = route.Tier;
        }
        else
        {
            tier = RankedTier.Beginner;
        }

        return (RunMode.Ranked, tier, route);
    }

    public static double? ClampElevationGain(double? elevationGainMeters, double distanceMeters)
    {
        if (!elevationGainMeters.HasValue || double.IsNaN(elevationGainMeters.Value) || double.IsInfinity(elevationGainMeters.Value))
        {
            return null;
        }

        if (elevationGainMeters.Value <= 0)
        {
            return 0;
        }

        var maxPhysicalGain = Math.Max(50.0, distanceMeters * 0.35);
        var clamped = Math.Min(elevationGainMeters.Value, maxPhysicalGain);
        return Math.Round(clamped, 1);
    }

    private static double CalculateSmoothedElevationGain(IReadOnlyList<GpxPoint> points)
    {
        const double hysteresisMeters = 4.0;
        const double maxStepSpikeMeters = 25.0;

        var validEleCount = points.Count(p => p.Elevation.HasValue && !double.IsNaN(p.Elevation.Value) && !double.IsInfinity(p.Elevation.Value));
        var windowSize = validEleCount >= 6 ? 6 : 1;

        var window = new Queue<double>(windowSize);
        double? referenceAltitude = null;
        double? lastAcceptedRaw = null;
        var totalGain = 0.0;

        for (var i = 0; i < points.Count; i++)
        {
            var curr = points[i];
            if (!curr.Elevation.HasValue || double.IsNaN(curr.Elevation.Value) || double.IsInfinity(curr.Elevation.Value))
            {
                continue;
            }

            // Stationary guard if timestamps are present
            if (i > 0 && points[i - 1].TimeUtc is { } prevTime && curr.TimeUtc is { } currTime)
            {
                var dt = (currTime - prevTime).TotalSeconds;
                if (dt > 0)
                {
                    var stepMeters = HaversineMeters(points[i - 1].Lat, points[i - 1].Lon, curr.Lat, curr.Lon);
                    if (stepMeters / dt < 0.5)
                    {
                        continue;
                    }
                }
            }

            var rawAlt = curr.Elevation.Value;
            if (lastAcceptedRaw.HasValue && Math.Abs(rawAlt - lastAcceptedRaw.Value) >= maxStepSpikeMeters)
            {
                continue;
            }
            lastAcceptedRaw = rawAlt;

            window.Enqueue(rawAlt);
            if (window.Count > windowSize)
            {
                window.Dequeue();
            }

            var smoothed = window.Average();
            if (!referenceAltitude.HasValue)
            {
                referenceAltitude = smoothed;
                continue;
            }

            var diff = smoothed - referenceAltitude.Value;
            if (diff >= hysteresisMeters)
            {
                totalGain += diff;
                referenceAltitude = smoothed;
            }
            else if (diff <= -hysteresisMeters)
            {
                referenceAltitude = smoothed;
            }
        }

        return totalGain;
    }

    private async Task<(long? CommunityId, long? ScheduleId, long? EventId)> ResolveAndValidateLinksAsync(
        User actor,
        long? communityId,
        long? scheduleId,
        long? eventId,
        CancellationToken ct)
    {
        if (scheduleId.HasValue)
        {
            var sched = await db.RunningSchedules.FirstOrDefaultAsync(s => s.Id == scheduleId.Value, ct)
                ?? throw new DomainException("The linked running schedule was not found.", "running_schedule_id");

            if (!auth.CanViewCommunityMobile(actor, sched.CommunityId))
            {
                throw new ForbiddenException("You must belong to the schedule's community to link an activity.");
            }

            communityId ??= sched.CommunityId;
            if (communityId != sched.CommunityId)
            {
                throw new DomainException("The linked schedule does not belong to the specified community.", "running_schedule_id");
            }
        }

        if (eventId.HasValue)
        {
            var ev = await db.Events.FirstOrDefaultAsync(e => e.Id == eventId.Value, ct)
                ?? throw new DomainException("The linked event was not found.", "event_id");

            if (!auth.CanViewCommunityMobile(actor, ev.CommunityId))
            {
                throw new ForbiddenException("You must belong to the event's community to link an activity.");
            }

            communityId ??= ev.CommunityId;
            if (communityId != ev.CommunityId)
            {
                throw new DomainException("The linked event does not belong to the specified community.", "event_id");
            }
        }

        if (communityId.HasValue)
        {
            var comm = await db.Communities.FirstOrDefaultAsync(c => c.Id == communityId.Value, ct)
                ?? throw new DomainException("The specified community was not found.", "community_id");

            if (!auth.CanViewCommunityMobile(actor, comm.Id))
            {
                throw new ForbiddenException("You must be a member of this community to link an activity.");
            }
        }

        return (communityId, scheduleId, eventId);
    }

    public static RunningActivityDto ToDto(
        RunningActivity a,
        bool includeRoutePoints,
        RankedEvaluationResultDto? rankedResult = null)
    {
        var points = a.GetRoutePoints();
        var utcStart = DateTime.SpecifyKind(a.StartsAt, DateTimeKind.Utc);
        return new RunningActivityDto(
            a.Id,
            a.UserId,
            a.CommunityId,
            a.Community?.Name,
            a.RunningScheduleId,
            a.RunningSchedule?.Title,
            a.EventId,
            a.Event?.Title,
            a.Title,
            a.Notes,
            a.Source.ToApiValue(),
            a.DistanceMeters,
            Math.Round(a.DistanceMeters / 1000.0, 2),
            a.MovingTimeSeconds,
            a.ElapsedTimeSeconds,
            a.AveragePaceSecPerKm,
            a.ElevationGainMeters,
            utcStart.ToString("O", CultureInfo.InvariantCulture),
            a.Timezone,
            points.Length,
            includeRoutePoints ? points : null,
            a.CreatedAt,
            a.RunMode.ToApiValue(),
            a.RankedTier?.ToApiValue(),
            a.RecommendedRouteId,
            a.RecommendedRoute?.Name,
            a.RankedCompleted,
            a.XpEarned,
            a.RouteMatchPercent,
            rankedResult,
            KalcerCheckService.DeserializeResult(a.KalcerResultJson),
            a.KalcerCheckCount);
    }

    private static double? ComputePaceSecPerKm(double distanceMeters, int movingTimeSeconds) =>
        distanceMeters >= 10 && movingTimeSeconds > 0
            ? Math.Round(movingTimeSeconds / (distanceMeters / 1000.0), 1)
            : null;

    private static double[][] SanitizeAndDownsample(double[][]? raw)
    {
        if (raw is null || raw.Length == 0)
        {
            return [];
        }

        var valid = raw
            .Where(p => p is { Length: >= 2 } && p[0] is >= -90 and <= 90 && p[1] is >= -180 and <= 180)
            .Select(p => new[] { p[0], p[1] })
            .ToList();

        if (valid.Count <= MaxStoredPoints)
        {
            return [.. valid];
        }

        var result = new List<double[]>(MaxStoredPoints);
        var step = (valid.Count - 1) / (double)(MaxStoredPoints - 1);
        for (var i = 0; i < MaxStoredPoints; i++)
        {
            var idx = Math.Min(valid.Count - 1, (int)Math.Round(i * step));
            result.Add(valid[idx]);
        }

        return [.. result];
    }

    private static double CalculateTotalDistanceMeters(double[][] points)
    {
        var total = 0.0;
        for (var i = 1; i < points.Length; i++)
        {
            var step = HaversineMeters(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1]);
            if (step >= 2.0)
            {
                total += step;
            }
        }
        return total;
    }

    public static double HaversineMeters(double lat1, double lon1, double lat2, double lon2)
    {
        const double earthRadiusM = 6371000.0;
        var dLat = DegreesToRadians(lat2 - lat1);
        var dLon = DegreesToRadians(lon2 - lon1);
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2)
                + Math.Cos(DegreesToRadians(lat1)) * Math.Cos(DegreesToRadians(lat2))
                * Math.Sin(dLon / 2) * Math.Sin(dLon / 2);
        var c = 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
        return earthRadiusM * c;
    }

    private static double DegreesToRadians(double deg) => deg * (Math.PI / 180.0);

    private sealed record GpxPoint(double Lat, double Lon, double? Elevation, DateTime? TimeUtc);
}
