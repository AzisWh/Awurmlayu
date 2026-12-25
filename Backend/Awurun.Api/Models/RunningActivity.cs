using System.Text.Json;

namespace Awurun.Api.Models;

public class RunningActivity
{
    public long Id { get; set; }
    public long UserId { get; set; }
    public long? CommunityId { get; set; }
    public long? RunningScheduleId { get; set; }
    public long? EventId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public ActivitySource Source { get; set; } = ActivitySource.Gps;
    public double DistanceMeters { get; set; }
    public int MovingTimeSeconds { get; set; }
    public int ElapsedTimeSeconds { get; set; }
    public double? AveragePaceSecPerKm { get; set; }
    public double? ElevationGainMeters { get; set; }
    public DateTime StartsAt { get; set; }
    public string Timezone { get; set; } = "UTC";
    public string? RoutePointsJson { get; set; }
    public RunMode RunMode { get; set; } = RunMode.Classic;
    public RankedTier? RankedTier { get; set; }
    public long? RecommendedRouteId { get; set; }
    public bool RankedCompleted { get; set; }
    public int XpEarned { get; set; }
    public double? RouteMatchPercent { get; set; }
    public string? KalcerVerdict { get; set; }
    public int? KalcerScore { get; set; }
    public string? KalcerResultJson { get; set; }
    public int KalcerCheckCount { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public User User { get; set; } = null!;
    public Community? Community { get; set; }
    public RunningSchedule? RunningSchedule { get; set; }
    public Event? Event { get; set; }
    public RecommendedRoute? RecommendedRoute { get; set; }

    public double[][] GetRoutePoints()
    {
        if (string.IsNullOrWhiteSpace(RoutePointsJson))
        {
            return [];
        }

        return JsonSerializer.Deserialize<double[][]>(RoutePointsJson) ?? [];
    }

    public void SetRoutePoints(IEnumerable<double[]>? points)
    {
        if (points is null)
        {
            RoutePointsJson = null;
            return;
        }

        var list = points.Where(p => p.Length >= 2).Select(p => new[] { Math.Round(p[0], 6), Math.Round(p[1], 6) }).ToArray();
        RoutePointsJson = list.Length == 0 ? null : JsonSerializer.Serialize(list);
    }
}
