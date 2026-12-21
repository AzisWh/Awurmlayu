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
[Route("api/v1/communities/{communityId:long}")]
public class MobileCommunityResourcesController(
    AppDbContext db,
    AuthorizationService auth,
    EventService eventService) : ControllerBase
{
    [HttpGet("schedules")]
    public async Task<ActionResult<PaginatedResponse<ScheduleDto>>> SchedulesIndex(
        long communityId,
        [FromQuery] string? search,
        [FromQuery] string? status,
        [FromQuery] string? from,
        [FromQuery] string? to,
        [FromQuery] string? period,
        [FromQuery] int page = 1,
        [FromQuery(Name = "per_page")] int perPage = 20,
        CancellationToken ct = default)
    {
        var user = HttpContext.GetCurrentUser();
        var community = await auth.GetMobileCommunityOrThrowAsync(user, communityId, ct);

        page = Math.Max(1, page);
        perPage = Math.Clamp(perPage, 1, 100);

        var query = db.RunningSchedules
            .Include(s => s.Community)
            .Where(s => s.CommunityId == community.Id);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(s => s.Title.ToLower().Contains(term));
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            if (!EnumExtensions.TryParseScheduleStatus(status, out var parsedStatus))
            {
                throw new DomainException("Status must be scheduled, cancelled, or completed.", "status");
            }
            query = query.Where(s => s.Status == parsedStatus);
        }

        if (!string.IsNullOrWhiteSpace(from))
        {
            var fromDate = TimezoneHelper.ParseDate(from, "from");
            query = query.Where(s => s.ScheduleDate >= fromDate);
        }

        if (!string.IsNullOrWhiteSpace(to))
        {
            var toDate = TimezoneHelper.ParseDate(to, "to");
            query = query.Where(s => s.ScheduleDate <= toDate);
        }

        var now = DateTime.UtcNow;
        if (string.Equals(period, "upcoming", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(s => s.StartsAt >= now);
        }
        else if (string.Equals(period, "past", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(s => s.StartsAt < now);
        }

        var total = await query.CountAsync(ct);
        var rows = await query
            .OrderBy(s => s.StartsAt)
            .Skip((page - 1) * perPage)
            .Take(perPage)
            .ToListAsync(ct);

        var canManage = auth.CanManageCommunityContent(user, community.Id);
        var items = rows.Select(s => DtoMapper.ToScheduleDto(s, canManage)).ToList();
        return Ok(ApiResult.Paginated(items, page, perPage, total, "Schedules retrieved."));
    }

    [HttpGet("schedules/{scheduleId:long}")]
    public async Task<ActionResult<ApiResponse<ScheduleDto>>> SchedulesShow(
        long communityId,
        long scheduleId,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var community = await auth.GetMobileCommunityOrThrowAsync(user, communityId, ct);

        var schedule = await db.RunningSchedules
            .Include(s => s.Community)
            .FirstOrDefaultAsync(s => s.CommunityId == community.Id && s.Id == scheduleId, ct)
            ?? throw new NotFoundException("Schedule not found.");

        var canManage = auth.CanManageCommunityContent(user, community.Id);
        return Ok(ApiResult.Ok(DtoMapper.ToScheduleDto(schedule, canManage), "Schedule retrieved."));
    }

    [HttpGet("recurring-schedules")]
    public async Task<ActionResult<PaginatedResponse<RecurringScheduleDto>>> RecurringIndex(
        long communityId,
        [FromQuery] string? search,
        [FromQuery] string? active,
        [FromQuery] int page = 1,
        [FromQuery(Name = "per_page")] int perPage = 20,
        CancellationToken ct = default)
    {
        var user = HttpContext.GetCurrentUser();
        var community = await auth.GetMobileCommunityOrThrowAsync(user, communityId, ct);

        page = Math.Max(1, page);
        perPage = Math.Clamp(perPage, 1, 100);

        var query = db.RecurringSchedules
            .Include(r => r.Community)
            .Where(r => r.CommunityId == community.Id);

        var isMemberOnly = !user.IsSuperAdmin && user.GetCommunityRole(community.Id) == CommunityRole.Member;
        if (isMemberOnly)
        {
            query = query.Where(r => r.IsActive);
        }
        else if (!string.IsNullOrWhiteSpace(active))
        {
            var isActive = active.Trim().ToLowerInvariant() is "1" or "true";
            query = query.Where(r => r.IsActive == isActive);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(r => r.Title.ToLower().Contains(term));
        }

        var total = await query.CountAsync(ct);
        var rows = await query
            .OrderBy(r => r.Title)
            .Skip((page - 1) * perPage)
            .Take(perPage)
            .ToListAsync(ct);

        var items = rows.Select(DtoMapper.ToRecurringScheduleDto).ToList();
        return Ok(ApiResult.Paginated(items, page, perPage, total, "Recurring schedules retrieved."));
    }

    [HttpGet("recurring-schedules/{recurringScheduleId:long}")]
    public async Task<ActionResult<ApiResponse<RecurringScheduleDto>>> RecurringShow(
        long communityId,
        long recurringScheduleId,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var community = await auth.GetMobileCommunityOrThrowAsync(user, communityId, ct);

        var query = db.RecurringSchedules
            .Include(r => r.Community)
            .Where(r => r.CommunityId == community.Id && r.Id == recurringScheduleId);

        if (!user.IsSuperAdmin && user.GetCommunityRole(community.Id) == CommunityRole.Member)
        {
            query = query.Where(r => r.IsActive);
        }

        var template = await query.FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("Recurring schedule not found.");

        return Ok(ApiResult.Ok(DtoMapper.ToRecurringScheduleDto(template), "Recurring schedule retrieved."));
    }

    [HttpGet("events")]
    public async Task<ActionResult<PaginatedResponse<EventDto>>> EventsIndex(
        long communityId,
        [FromQuery] string? search,
        [FromQuery] int page = 1,
        [FromQuery(Name = "per_page")] int perPage = 20,
        CancellationToken ct = default)
    {
        var user = HttpContext.GetCurrentUser();
        var community = await auth.GetMobileCommunityOrThrowAsync(user, communityId, ct);

        page = Math.Max(1, page);
        perPage = Math.Clamp(perPage, 1, 100);

        var query = db.Events
            .Include(e => e.Community)
            .Include(e => e.Creator)
            .Where(e => e.CommunityId == community.Id && e.Status == EventStatus.Published);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(e => e.Title.ToLower().Contains(term));
        }

        var total = await query.CountAsync(ct);
        var rows = await query
            .OrderBy(e => e.StartsAt)
            .Skip((page - 1) * perPage)
            .Take(perPage)
            .ToListAsync(ct);

        var canManage = auth.CanManageCommunityContent(user, community.Id);
        var items = rows.Select(e =>
        {
            var hasPoster = eventService.HasExistingPoster(e);
            return DtoMapper.ToEventDto(e, canManage, hasPoster, hasPoster ? $"/api/v1/events/{e.Id}/poster" : null);
        }).ToList();

        return Ok(ApiResult.Paginated(items, page, perPage, total, "Community events retrieved."));
    }

    [HttpGet("events/{eventId:long}")]
    public async Task<ActionResult<ApiResponse<EventDto>>> EventsShow(
        long communityId,
        long eventId,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var community = await auth.GetMobileCommunityOrThrowAsync(user, communityId, ct);

        var ev = await db.Events
            .Include(e => e.Community)
            .Include(e => e.Creator)
            .FirstOrDefaultAsync(
                e => e.CommunityId == community.Id && e.Id == eventId && e.Status == EventStatus.Published,
                ct)
            ?? throw new NotFoundException("Event not found.");

        var canManage = auth.CanManageCommunityContent(user, community.Id);
        var hasPoster = eventService.HasExistingPoster(ev);
        return Ok(ApiResult.Ok(
            DtoMapper.ToEventDto(ev, canManage, hasPoster, hasPoster ? $"/api/v1/events/{ev.Id}/poster" : null),
            "Event retrieved."));
    }
}
