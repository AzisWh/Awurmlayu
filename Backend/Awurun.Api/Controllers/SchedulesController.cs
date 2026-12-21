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
[Route("api/v1/schedules")]
public class SchedulesController(
    AppDbContext db,
    AuthorizationService auth,
    RunningScheduleService scheduleService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PaginatedResponse<ScheduleDto>>> Index(
        [FromQuery(Name = "community_id")] long? communityId,
        [FromQuery] string? search,
        [FromQuery] string? status,
        [FromQuery] string? from,
        [FromQuery] string? to,
        [FromQuery] string? period,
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

        var query = db.RunningSchedules
            .Include(s => s.Community)
            .Where(s => managedIds.Contains(s.CommunityId));

        if (communityId.HasValue)
        {
            await auth.GetManagedCommunityOrThrowAsync(user, communityId.Value, ct);
            query = query.Where(s => s.CommunityId == communityId.Value);
        }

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
            .OrderByDescending(s => s.StartsAt)
            .Skip((page - 1) * perPage)
            .Take(perPage)
            .ToListAsync(ct);

        var items = rows.Select(s => DtoMapper.ToScheduleDto(s, canManage: true)).ToList();
        return Ok(ApiResult.Paginated(items, page, perPage, total, "Running schedules retrieved."));
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<ScheduleDto>>> Store(
        [FromBody] CreateScheduleRequest req,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var schedule = await scheduleService.CreateAsync(user, req, ct);
        return StatusCode(
            StatusCodes.Status201Created,
            ApiResult.Ok(DtoMapper.ToScheduleDto(schedule, canManage: true), "Running schedule created."));
    }

    [HttpGet("{id:long}")]
    public async Task<ActionResult<ApiResponse<ScheduleDto>>> Show(long id, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var schedule = await db.RunningSchedules
            .Include(s => s.Community)
            .FirstOrDefaultAsync(s => s.Id == id, ct)
            ?? throw new NotFoundException("Running schedule not found.");

        var canManage = auth.CanManageCommunityContent(user, schedule.CommunityId);
        if (!canManage && (!auth.CanViewCommunityMobile(user, schedule.CommunityId) || schedule.Community.IsArchived))
        {
            throw new ForbiddenException("You do not have access to this running schedule.");
        }

        return Ok(ApiResult.Ok(DtoMapper.ToScheduleDto(schedule, canManage), "Running schedule retrieved."));
    }

    [HttpPut("{id:long}")]
    public async Task<ActionResult<ApiResponse<ScheduleDto>>> Update(
        long id,
        [FromBody] UpdateScheduleRequest req,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var updated = await scheduleService.UpdateAsync(user, id, req, ct);
        return Ok(ApiResult.Ok(DtoMapper.ToScheduleDto(updated, canManage: true), "Running schedule updated."));
    }

    [HttpPatch("{id:long}/cancel")]
    public async Task<ActionResult<ApiResponse<ScheduleDto>>> Cancel(long id, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var updated = await scheduleService.CancelAsync(user, id, ct);
        return Ok(ApiResult.Ok(DtoMapper.ToScheduleDto(updated, canManage: true), "Running schedule cancelled."));
    }

    [HttpPatch("{id:long}/complete")]
    public async Task<ActionResult<ApiResponse<ScheduleDto>>> Complete(long id, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var updated = await scheduleService.CompleteAsync(user, id, ct);
        return Ok(ApiResult.Ok(DtoMapper.ToScheduleDto(updated, canManage: true), "Running schedule marked completed."));
    }

    [HttpDelete("{id:long}")]
    public async Task<ActionResult<ApiResponse<object?>>> Destroy(long id, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        await scheduleService.DeleteSafelyAsync(user, id, ct);
        return Ok(ApiResult.OkMessage("One-time schedule deleted."));
    }
}
