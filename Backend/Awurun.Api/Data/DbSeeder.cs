using System.Text.Json;
using System.Text.Json.Serialization;
using Awurun.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Awurun.Api.Data;

public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext db, CancellationToken cancellationToken = default)
    {
        var community = await db.Communities
            .FirstOrDefaultAsync(c => c.Name == "Awurawurun Demo Community", cancellationToken);

        if (community is null)
        {
            community = new Community
            {
                Name = "Awurawurun Demo Community",
                Description = "Default seeded running community for testing Owner, Admin, and Member roles.",
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            db.Communities.Add(community);
            await db.SaveChangesAsync(cancellationToken);
        }

        var demoAccounts = new (string Name, string Email, string Password, UserRole UserRole, CommunityRole CommunityRole)[]
        {
            ("Demo Owner", "owner@playon.test", "OwnerPassword123!", UserRole.Owner, CommunityRole.Owner),
            ("Demo Admin", "admin@playon.test", "AdminPassword123!", UserRole.Admin, CommunityRole.Admin),
            ("Demo Member", "member@playon.test", "MemberPassword123!", UserRole.Member, CommunityRole.Member),
        };

        foreach (var (name, email, password, userRole, communityRole) in demoAccounts)
        {
            var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email, cancellationToken);
            if (user is null)
            {
                user = new User
                {
                    Name = name,
                    Email = email,
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword(password),
                    Role = userRole,
                    EmailVerifiedAt = DateTime.UtcNow,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                };
                db.Users.Add(user);
                await db.SaveChangesAsync(cancellationToken);
            }

            var membership = await db.CommunityMemberships
                .FirstOrDefaultAsync(m => m.CommunityId == community.Id && m.UserId == user.Id, cancellationToken);

            if (membership is null)
            {
                db.CommunityMemberships.Add(new CommunityMembership
                {
                    CommunityId = community.Id,
                    UserId = user.Id,
                    Role = communityRole,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                });
                await db.SaveChangesAsync(cancellationToken);
            }
        }

        await SeedRecommendedRoutesAsync(db, cancellationToken);
    }

    public static async Task SeedRecommendedRoutesAsync(AppDbContext db, CancellationToken cancellationToken = default)
    {
        var seedPath = ResolveSeedFilePath();
        if (seedPath is null)
        {
            return;
        }

        var json = await File.ReadAllTextAsync(seedPath, cancellationToken);
        var items = JsonSerializer.Deserialize<List<RouteSeedRow>>(json);
        if (items is null || items.Count == 0)
        {
            return;
        }

        var existingBySlug = await db.RecommendedRoutes
            .ToDictionaryAsync(r => r.Slug, cancellationToken);

        foreach (var row in items)
        {
            if (!EnumExtensions.TryParseRankedTier(row.Tier, out var tier))
            {
                continue;
            }

            if (existingBySlug.TryGetValue(row.Slug, out var existing))
            {
                existing.Name = row.Name;
                existing.City = row.City;
                existing.Tier = tier;
                existing.Description = row.Description;
                existing.StartLocationName = row.StartLocationName;
                existing.StartLat = row.StartLat;
                existing.StartLng = row.StartLng;
                existing.DistanceMeters = row.DistanceMeters;
                existing.EstimatedElevationMeters = row.EstimatedElevationMeters;
                existing.TargetPaceSecPerKm = row.TargetPaceSecPerKm;
                existing.XpReward = row.XpReward;
                existing.SetRoutePoints(row.RoutePoints);
                existing.SetThumbnailPoints(row.ThumbnailPoints);
                existing.IsActive = true;
                existing.UpdatedAt = DateTime.UtcNow;
            }
            else
            {
                var route = new RecommendedRoute
                {
                    Slug = row.Slug,
                    Name = row.Name,
                    City = row.City,
                    Tier = tier,
                    Description = row.Description,
                    StartLocationName = row.StartLocationName,
                    StartLat = row.StartLat,
                    StartLng = row.StartLng,
                    DistanceMeters = row.DistanceMeters,
                    EstimatedElevationMeters = row.EstimatedElevationMeters,
                    TargetPaceSecPerKm = row.TargetPaceSecPerKm,
                    XpReward = row.XpReward,
                    IsActive = true,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                };
                route.SetRoutePoints(row.RoutePoints);
                route.SetThumbnailPoints(row.ThumbnailPoints);
                db.RecommendedRoutes.Add(route);
            }
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private static string? ResolveSeedFilePath()
    {
        var candidates = new[]
        {
            Path.Combine(AppContext.BaseDirectory, "Data", "SemarangRoutesSeed.json"),
            Path.Combine(Directory.GetCurrentDirectory(), "Data", "SemarangRoutesSeed.json"),
            Path.Combine(Directory.GetCurrentDirectory(), "Awurun.Api", "Data", "SemarangRoutesSeed.json"),
        };

        return candidates.FirstOrDefault(File.Exists);
    }

    private sealed class RouteSeedRow
    {
        [JsonPropertyName("slug")] public string Slug { get; set; } = string.Empty;
        [JsonPropertyName("name")] public string Name { get; set; } = string.Empty;
        [JsonPropertyName("city")] public string City { get; set; } = "Semarang";
        [JsonPropertyName("tier")] public string Tier { get; set; } = "beginner";
        [JsonPropertyName("description")] public string Description { get; set; } = string.Empty;
        [JsonPropertyName("start_location_name")] public string StartLocationName { get; set; } = string.Empty;
        [JsonPropertyName("start_lat")] public double StartLat { get; set; }
        [JsonPropertyName("start_lng")] public double StartLng { get; set; }
        [JsonPropertyName("distance_meters")] public double DistanceMeters { get; set; }
        [JsonPropertyName("estimated_elevation_meters")] public int EstimatedElevationMeters { get; set; }
        [JsonPropertyName("target_pace_sec_per_km")] public int? TargetPaceSecPerKm { get; set; }
        [JsonPropertyName("xp_reward")] public int XpReward { get; set; }
        [JsonPropertyName("route_points")] public double[][] RoutePoints { get; set; } = [];
        [JsonPropertyName("thumbnail_points")] public double[][] ThumbnailPoints { get; set; } = [];
    }
}
