using System.Text.Json;

namespace Awurun.Api.Models;

public class RecommendedRoute
{
    public long Id { get; set; }
    public string Slug { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string City { get; set; } = "Semarang";
    public RankedTier Tier { get; set; } = RankedTier.Beginner;
    public string Description { get; set; } = string.Empty;
    public string StartLocationName { get; set; } = string.Empty;
    public double StartLat { get; set; }
    public double StartLng { get; set; }
    public double DistanceMeters { get; set; }
    public int EstimatedElevationMeters { get; set; }
    public int? TargetPaceSecPerKm { get; set; }
    public int XpReward { get; set; }
    public string RoutePointsJson { get; set; } = "[]";
    public string ThumbnailPointsJson { get; set; } = "[]";
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public double[][] GetRoutePoints()
    {
        if (string.IsNullOrWhiteSpace(RoutePointsJson))
        {
            return [];
        }

        return JsonSerializer.Deserialize<double[][]>(RoutePointsJson) ?? [];
    }

    public void SetRoutePoints(IEnumerable<double[]> points)
    {
        var list = points
            .Where(p => p.Length >= 2)
            .Select(p => new[] { Math.Round(p[0], 6), Math.Round(p[1], 6) })
            .ToArray();
        RoutePointsJson = JsonSerializer.Serialize(list);
    }

    public double[][] GetThumbnailPoints()
    {
        if (string.IsNullOrWhiteSpace(ThumbnailPointsJson))
        {
            return [];
        }

        return JsonSerializer.Deserialize<double[][]>(ThumbnailPointsJson) ?? [];
    }

    public void SetThumbnailPoints(IEnumerable<double[]> points)
    {
        var list = points
            .Where(p => p.Length >= 2)
            .Select(p => new[] { Math.Round(p[0], 6), Math.Round(p[1], 6) })
            .ToArray();
        ThumbnailPointsJson = JsonSerializer.Serialize(list);
    }
}
