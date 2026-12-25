using System.Text.Json;
using Awurun.Api.Data;
using Awurun.Api.DTOs;
using Awurun.Api.Middleware;
using Awurun.Api.Models;
using Awurun.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Awurun.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/v1")]
public class ActivitiesController(
    AppDbContext db,
    AuthorizationService auth,
    RunningActivityService activityService,
    KalcerCheckService kalcerCheckService) : ControllerBase
{
    [HttpGet("activities")]
    public async Task<ActionResult<PaginatedResponse<RunningActivityDto>>> Index(
        [FromQuery(Name = "community_id")] long? communityId,
        [FromQuery] string? source,
        [FromQuery] int page = 1,
        [FromQuery(Name = "per_page")] int perPage = 20,
        CancellationToken ct = default)
    {
        var user = HttpContext.GetCurrentUser();
        page = Math.Max(1, page);
        perPage = Math.Clamp(perPage, 1, 100);

        var query = db.RunningActivities
            .Include(a => a.Community)
            .Include(a => a.RunningSchedule)
            .Include(a => a.Event)
            .Include(a => a.RecommendedRoute)
            .Where(a => a.UserId == user.Id);

        if (communityId.HasValue)
        {
            query = query.Where(a => a.CommunityId == communityId.Value);
        }

        if (!string.IsNullOrWhiteSpace(source))
        {
            if (!EnumExtensions.TryParseActivitySource(source, out var parsedSource))
            {
                throw new DomainException("Source must be gps, gpx, or manual.", "source");
            }
            query = query.Where(a => a.Source == parsedSource);
        }

        var total = await query.CountAsync(ct);
        var rows = await query
            .OrderByDescending(a => a.StartsAt)
            .Skip((page - 1) * perPage)
            .Take(perPage)
            .ToListAsync(ct);

        var items = rows.Select(a => RunningActivityService.ToDto(a, includeRoutePoints: false)).ToList();
        return Ok(ApiResult.Paginated(items, page, perPage, total, "Running activities retrieved."));
    }

    [HttpGet("activities/{id:long}")]
    public async Task<ActionResult<ApiResponse<RunningActivityDto>>> Show(long id, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var activity = await db.RunningActivities
            .Include(a => a.Community)
            .Include(a => a.RunningSchedule)
            .Include(a => a.Event)
            .Include(a => a.RecommendedRoute)
            .FirstOrDefaultAsync(a => a.Id == id, ct)
            ?? throw new NotFoundException("Running activity not found.");

        var isOwner = activity.UserId == user.Id || user.IsSuperAdmin;
        var isCommunityPeer = activity.CommunityId.HasValue
            && auth.CanViewCommunityMobile(user, activity.CommunityId.Value);

        if (!isOwner && !isCommunityPeer)
        {
            throw new ForbiddenException("You do not have access to this running activity.");
        }

        return Ok(ApiResult.Ok(RunningActivityService.ToDto(activity, includeRoutePoints: true), "Running activity retrieved."));
    }

    [HttpPost("activities")]
    public async Task<ActionResult<ApiResponse<RunningActivityDto>>> Store(
        [FromBody] CreateActivityRequest req,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var (created, rankedResult) = await activityService.CreateAsync(user, req, ct);
        return StatusCode(
            StatusCodes.Status201Created,
            ApiResult.Ok(RunningActivityService.ToDto(created, includeRoutePoints: true, rankedResult), "Running activity recorded."));
    }

    [HttpPost("activities/import-gpx")]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<ApiResponse<RunningActivityDto>>> ImportGpx(
        [FromForm] ImportGpxFormRequest req,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var (imported, rankedResult) = await activityService.ImportGpxAsync(user, req, ct);
        return StatusCode(
            StatusCodes.Status201Created,
            ApiResult.Ok(RunningActivityService.ToDto(imported, includeRoutePoints: true, rankedResult), "GPX activity imported."));
    }

    [HttpPost("activities/{id:long}/kalcer-check")]
    [RequestSizeLimit(4 * 1024 * 1024)]
    public async Task<ActionResult<ApiResponse<KalcerCheckResponse>>> KalcerCheck(
        long id,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        KalcerCheckResponse result;

        if (Request.HasFormContentType)
        {
            var form = await Request.ReadFormAsync(ct);
            var photo = form.Files.GetFile("photo") ?? form.Files.FirstOrDefault();
            result = await kalcerCheckService.CheckActivityPhotoAsync(user, id, photo, ct);
        }
        else
        {
            KalcerCheckBase64Request? jsonReq = null;
            try
            {
                jsonReq = await JsonSerializer.DeserializeAsync<KalcerCheckBase64Request>(
                    Request.Body,
                    new JsonSerializerOptions
                    {
                        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
                        PropertyNameCaseInsensitive = true
                    },
                    ct);
            }
            catch
            {
                throw new DomainException("Please take or choose a photo first.", "photo");
            }

            result = await kalcerCheckService.CheckActivityPhotoBase64Async(user, id, jsonReq, ct);
        }

        var message = result.IsValid
            ? "Kalcer Check completed."
            : (result.FramingFeedback ?? "Please retake your photo inside the outline.");
        return Ok(ApiResult.Ok(result, message));
    }

    [HttpPatch("activities/{id:long}/link")]
    public async Task<ActionResult<ApiResponse<RunningActivityDto>>> Link(
        long id,
        [FromBody] LinkActivityRequest req,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var updated = await activityService.LinkAsync(user, id, req, ct);
        return Ok(ApiResult.Ok(RunningActivityService.ToDto(updated, includeRoutePoints: false), "Activity link updated."));
    }

    [HttpDelete("activities/{id:long}")]
    public async Task<ActionResult<ApiResponse<object?>>> Destroy(long id, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        await activityService.DeleteAsync(user, id, ct);
        return Ok(ApiResult.OkMessage("Running activity deleted."));
    }

    [HttpGet("communities/{communityId:long}/leaderboard")]
    public async Task<ActionResult<ApiResponse<CommunityLeaderboardPayload>>> CommunityLeaderboard(
        long communityId,
        [FromQuery] string period = "month",
        CancellationToken ct = default)
    {
        var user = HttpContext.GetCurrentUser();
        var community = await db.Communities.FirstOrDefaultAsync(c => c.Id == communityId, ct)
            ?? throw new NotFoundException("Community not found.");

        var canView = auth.CanViewCommunityAdmin(user, communityId)
            || (!community.IsArchived && auth.CanViewCommunityMobile(user, communityId));

        if (!canView)
        {
            throw new ForbiddenException("You do not have access to this community leaderboard.");
        }

        var normalizedPeriod = period.Trim().ToLowerInvariant();
        if (normalizedPeriod is not ("week" or "month" or "all"))
        {
            throw new DomainException("Period must be week, month, or all.", "period");
        }

        var query = db.RunningActivities
            .Include(a => a.User)
            .Where(a => a.CommunityId == communityId);

        if (normalizedPeriod == "week")
        {
            query = query.Where(a => a.StartsAt >= DateTime.UtcNow.AddDays(-7));
        }
        else if (normalizedPeriod == "month")
        {
            query = query.Where(a => a.StartsAt >= DateTime.UtcNow.AddDays(-30));
        }

        var activities = await query.ToListAsync(ct);

        var entries = activities
            .GroupBy(a => new { a.UserId, a.User.Name })
            .Select(g =>
            {
                var totalDist = g.Sum(x => x.DistanceMeters);
                var totalTime = g.Sum(x => x.MovingTimeSeconds);
                double? avgPace = totalDist >= 10 && totalTime > 0
                    ? Math.Round(totalTime / (totalDist / 1000.0), 1)
                    : null;

                return new
                {
                    g.Key.UserId,
                    UserName = g.Key.Name,
                    Count = g.Count(),
                    TotalDistanceMeters = Math.Round(totalDist, 2),
                    TotalDistanceKm = Math.Round(totalDist / 1000.0, 2),
                    TotalMovingTimeSeconds = totalTime,
                    AveragePaceSecPerKm = avgPace
                };
            })
            .OrderByDescending(x => x.TotalDistanceMeters)
            .ThenByDescending(x => x.Count)
            .Select((x, idx) => new LeaderboardEntryDto(
                idx + 1,
                x.UserId,
                x.UserName,
                x.Count,
                x.TotalDistanceMeters,
                x.TotalDistanceKm,
                x.TotalMovingTimeSeconds,
                x.AveragePaceSecPerKm))
            .ToList();

        var payload = new CommunityLeaderboardPayload(
            community.Id,
            community.Name,
            normalizedPeriod,
            entries);

        return Ok(ApiResult.Ok(payload, "Community leaderboard retrieved."));
    }
}
