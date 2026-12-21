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
[Route("api/v1/communities")]
public class CommunitiesController(
    AppDbContext db,
    AuthorizationService auth,
    CommunityService communityService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PaginatedResponse<CommunityDto>>> Index(
        [FromQuery] string? scope,
        [FromQuery] string? search,
        [FromQuery] string? status,
        [FromQuery] int page = 1,
        [FromQuery] int perPage = 15,
        CancellationToken ct = default)
    {
        var user = HttpContext.GetCurrentUser();
        page = Math.Max(1, page);
        perPage = Math.Clamp(perPage, 1, 100);

        var isMobileScope = string.Equals(scope, "mobile", StringComparison.OrdinalIgnoreCase)
            || !user.CanAccessAdminDashboard();

        var query = db.Communities.AsQueryable();

        if (isMobileScope)
        {
            query = query.Where(c => c.ArchivedAt == null);
            if (!user.IsSuperAdmin)
            {
                var memberCommunityIds = user.CommunityMemberships.Select(m => m.CommunityId).ToList();
                query = query.Where(c => memberCommunityIds.Contains(c.Id));
            }
        }
        else
        {
            if (!user.IsSuperAdmin)
            {
                var managedIds = user.CommunityMemberships
                    .Where(m => m.Role is CommunityRole.Owner or CommunityRole.Admin)
                    .Select(m => m.CommunityId)
                    .ToList();
                query = query.Where(c => managedIds.Contains(c.Id));
            }

            if (string.Equals(status, "active", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(c => c.ArchivedAt == null);
            }
            else if (string.Equals(status, "archived", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(c => c.ArchivedAt != null);
            }
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(c => c.Name.ToLower().Contains(term));
        }

        var total = await query.CountAsync(ct);
        var rows = await query
            .OrderBy(c => c.ArchivedAt.HasValue ? 1 : 0)
            .ThenBy(c => c.Name)
            .Skip((page - 1) * perPage)
            .Take(perPage)
            .Select(c => new
            {
                Community = c,
                MembersCount = c.Memberships.Count,
                EventsCount = c.Events.Count,
                RunningSchedulesCount = c.RunningSchedules.Count,
                RecurringSchedulesCount = c.RecurringSchedules.Count
            })
            .ToListAsync(ct);

        var items = rows
            .Select(r => MapCommunityDto(r.Community, user, r.MembersCount, r.EventsCount, r.RunningSchedulesCount, r.RecurringSchedulesCount))
            .ToList();

        return Ok(ApiResult.Paginated(items, page, perPage, total, "Communities retrieved."));
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<CommunityDto>>> Store(
        [FromBody] CreateCommunityRequest req,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var community = await communityService.CreateAsync(user, req.Name, req.Description, ct);

        // Reload user's memberships so MyRole & permissions reflect Owner immediately
        user.CommunityMemberships.Add(new CommunityMembership
        {
            CommunityId = community.Id,
            UserId = user.Id,
            Role = CommunityRole.Owner,
            Community = community
        });

        var dto = MapCommunityDto(community, user, 1, 0, 0, 0);
        return StatusCode(StatusCodes.Status201Created, ApiResult.Ok(dto, "Community created."));
    }

    [HttpGet("{id:long}")]
    public async Task<ActionResult<ApiResponse<CommunityDto>>> Show(long id, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var row = await db.Communities
            .Where(c => c.Id == id)
            .Select(c => new
            {
                Community = c,
                MembersCount = c.Memberships.Count,
                EventsCount = c.Events.Count,
                RunningSchedulesCount = c.RunningSchedules.Count,
                RecurringSchedulesCount = c.RecurringSchedules.Count
            })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("Community not found.");

        var isAdmin = auth.CanViewCommunityAdmin(user, id);
        var isMobileMember = auth.CanViewCommunityMobile(user, id);

        if (!isAdmin && !isMobileMember)
        {
            throw new ForbiddenException("You do not have access to this community.");
        }

        if (!isAdmin && row.Community.IsArchived)
        {
            throw new NotFoundException("Community not found.");
        }

        var dto = MapCommunityDto(row.Community, user, row.MembersCount, row.EventsCount, row.RunningSchedulesCount, row.RecurringSchedulesCount);
        return Ok(ApiResult.Ok(dto, "Community retrieved."));
    }

    [HttpPut("{id:long}")]
    public async Task<ActionResult<ApiResponse<CommunityDto>>> Update(
        long id,
        [FromBody] UpdateCommunityRequest req,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var community = await communityService.UpdateAsync(user, id, req.Name, req.Description, ct);
        return Ok(ApiResult.Ok(await LoadCommunityDtoAsync(community.Id, user, ct), "Community updated."));
    }

    [HttpPatch("{id:long}/archive")]
    public async Task<ActionResult<ApiResponse<CommunityDto>>> Archive(long id, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var community = await communityService.ArchiveAsync(user, id, ct);
        return Ok(ApiResult.Ok(await LoadCommunityDtoAsync(community.Id, user, ct), "Community archived. Historical records remain preserved."));
    }

    [HttpPatch("{id:long}/restore")]
    public async Task<ActionResult<ApiResponse<CommunityDto>>> Restore(long id, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var community = await communityService.RestoreAsync(user, id, ct);
        return Ok(ApiResult.Ok(await LoadCommunityDtoAsync(community.Id, user, ct), "Community restored."));
    }

    [HttpDelete("{id:long}")]
    public async Task<ActionResult<ApiResponse<object?>>> Destroy(long id, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        await communityService.DeleteAsync(user, id, ct);
        return Ok(ApiResult.OkMessage("Community deleted."));
    }

    private async Task<CommunityDto> LoadCommunityDtoAsync(long communityId, User user, CancellationToken ct)
    {
        var row = await db.Communities
            .Where(c => c.Id == communityId)
            .Select(c => new
            {
                Community = c,
                MembersCount = c.Memberships.Count,
                EventsCount = c.Events.Count,
                RunningSchedulesCount = c.RunningSchedules.Count,
                RecurringSchedulesCount = c.RecurringSchedules.Count
            })
            .FirstAsync(ct);

        return MapCommunityDto(row.Community, user, row.MembersCount, row.EventsCount, row.RunningSchedulesCount, row.RecurringSchedulesCount);
    }

    internal static CommunityDto MapCommunityDto(
        Community community,
        User user,
        int membersCount,
        int eventsCount,
        int runningCount,
        int recurringCount)
    {
        var role = user.GetCommunityRole(community.Id);
        var isOwnerOrSuperAdmin = user.IsSuperAdmin || role == CommunityRole.Owner;
        var canManageMembersRole = user.IsSuperAdmin || role is CommunityRole.Owner or CommunityRole.Admin;
        var hasContent = eventsCount > 0 || runningCount > 0 || recurringCount > 0;

        return new CommunityDto(
            community.Id,
            community.Name,
            community.Description,
            community.IsArchived,
            community.ArchivedAt,
            community.CreatedAt,
            user.IsSuperAdmin && role is null ? "super_admin" : role?.ToApiValue(),
            membersCount,
            eventsCount,
            runningCount,
            recurringCount,
            isOwnerOrSuperAdmin && community.CanBeEdited(),
            isOwnerOrSuperAdmin && community.CanBeArchived(),
            isOwnerOrSuperAdmin && community.CanBeRestored(),
            isOwnerOrSuperAdmin && !hasContent,
            canManageMembersRole && community.CanManageMembers(),
            isOwnerOrSuperAdmin);
    }
}
