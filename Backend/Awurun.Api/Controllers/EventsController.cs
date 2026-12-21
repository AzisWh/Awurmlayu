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
[Route("api/v1/events")]
public class EventsController(
    AppDbContext db,
    AuthorizationService auth,
    EventService eventService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PaginatedResponse<EventDto>>> Index(
        [FromQuery(Name = "community_id")] long? communityId,
        [FromQuery] string? search,
        [FromQuery] string? status,
        [FromQuery] string? from,
        [FromQuery] string? to,
        [FromQuery] int page = 1,
        [FromQuery(Name = "per_page")] int perPage = 15,
        CancellationToken ct = default)
    {
        var user = HttpContext.GetCurrentUser();
        auth.EnsureDashboardAccess(user);

        page = Math.Max(1, page);
        perPage = Math.Clamp(perPage, 1, 100);

        var managed = await auth.GetManagedCommunitiesAsync(user, ct);
        var managedIds = managed.Select(c => c.Id).ToList();

        var query = db.Events
            .Include(e => e.Community)
            .Include(e => e.Creator)
            .Where(e => managedIds.Contains(e.CommunityId));

        if (communityId.HasValue)
        {
            await auth.GetManagedCommunityOrThrowAsync(user, communityId.Value, ct);
            query = query.Where(e => e.CommunityId == communityId.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(e => e.Title.ToLower().Contains(term));
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            if (!EnumExtensions.TryParseEventStatus(status, out var parsedStatus))
            {
                throw new DomainException("Status must be draft, published, cancelled, or completed.", "status");
            }
            query = query.Where(e => e.Status == parsedStatus);
        }

        if (!string.IsNullOrWhiteSpace(from))
        {
            var fromDate = TimezoneHelper.ParseDate(from, "from").ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
            query = query.Where(e => e.StartsAt >= fromDate);
        }

        if (!string.IsNullOrWhiteSpace(to))
        {
            var toDate = TimezoneHelper.ParseDate(to, "to").ToDateTime(TimeOnly.MaxValue, DateTimeKind.Utc);
            query = query.Where(e => e.StartsAt <= toDate);
        }

        var total = await query.CountAsync(ct);
        var rows = await query
            .OrderByDescending(e => e.StartsAt)
            .Skip((page - 1) * perPage)
            .Take(perPage)
            .ToListAsync(ct);

        var items = rows.Select(e => MapEvent(e, canManage: true)).ToList();
        return Ok(ApiResult.Paginated(items, page, perPage, total, "Events retrieved."));
    }

    [HttpPost]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<ApiResponse<EventDto>>> Store(
        [FromForm] CreateEventFormRequest req,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var ev = await eventService.CreateAsync(user, req, ct);
        return StatusCode(
            StatusCodes.Status201Created,
            ApiResult.Ok(MapEvent(ev, canManage: true), "Event saved as draft."));
    }

    [HttpGet("{id:long}")]
    public async Task<ActionResult<ApiResponse<EventDto>>> Show(long id, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var ev = await db.Events
            .Include(e => e.Community)
            .Include(e => e.Creator)
            .FirstOrDefaultAsync(e => e.Id == id, ct)
            ?? throw new NotFoundException("Event not found.");

        var canManage = auth.CanManageCommunityContent(user, ev.CommunityId);
        if (!canManage)
        {
            var canViewMobile = auth.CanViewCommunityMobile(user, ev.CommunityId)
                && !ev.Community.IsArchived
                && ev.Status == EventStatus.Published;
            if (!canViewMobile)
            {
                throw new ForbiddenException("You do not have access to this event.");
            }
        }

        return Ok(ApiResult.Ok(MapEvent(ev, canManage), "Event retrieved."));
    }

    [HttpGet("{id:long}/poster")]
    public async Task<IActionResult> Poster(long id, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var ev = await db.Events
            .Include(e => e.Community)
            .FirstOrDefaultAsync(e => e.Id == id, ct)
            ?? throw new NotFoundException("Event not found.");

        var canManage = auth.CanManageCommunityContent(user, ev.CommunityId);
        var canViewMobile = auth.CanViewCommunityMobile(user, ev.CommunityId)
            && !ev.Community.IsArchived
            && ev.Status == EventStatus.Published;

        if (!canManage && !canViewMobile)
        {
            throw new ForbiddenException("You do not have access to this poster.");
        }

        var (fullPath, contentType) = eventService.GetPosterFile(ev);
        Response.Headers.CacheControl = "private, no-store";
        return PhysicalFile(fullPath, contentType);
    }

    [HttpPut("{id:long}")]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<ApiResponse<EventDto>>> Update(
        long id,
        [FromForm] UpdateEventFormRequest req,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var updated = await eventService.UpdateAsync(user, id, req, ct);
        return Ok(ApiResult.Ok(MapEvent(updated, canManage: true), "Event updated."));
    }

    [HttpPatch("{id:long}/publish")]
    public async Task<ActionResult<ApiResponse<EventDto>>> Publish(long id, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var updated = await eventService.PublishAsync(user, id, ct);
        return Ok(ApiResult.Ok(MapEvent(updated, canManage: true), "Event published."));
    }

    [HttpPatch("{id:long}/cancel")]
    public async Task<ActionResult<ApiResponse<EventDto>>> Cancel(long id, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var updated = await eventService.CancelAsync(user, id, ct);
        return Ok(ApiResult.Ok(MapEvent(updated, canManage: true), "Event cancelled."));
    }

    [HttpPatch("{id:long}/complete")]
    public async Task<ActionResult<ApiResponse<EventDto>>> Complete(long id, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var updated = await eventService.CompleteAsync(user, id, ct);
        return Ok(ApiResult.Ok(MapEvent(updated, canManage: true), "Event marked completed."));
    }

    [HttpDelete("{id:long}")]
    public async Task<ActionResult<ApiResponse<object?>>> Destroy(long id, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        await eventService.DeleteAsync(user, id, ct);
        return Ok(ApiResult.OkMessage("Draft event deleted."));
    }

    private EventDto MapEvent(Event e, bool canManage)
    {
        var hasPoster = eventService.HasExistingPoster(e);
        var posterUrl = hasPoster ? $"/api/v1/events/{e.Id}/poster" : null;
        return DtoMapper.ToEventDto(e, canManage, hasPoster, posterUrl);
    }
}
