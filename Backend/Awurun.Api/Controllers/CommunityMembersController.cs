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
[Route("api/v1/communities/{communityId:long}/members")]
public class CommunityMembersController(
    AppDbContext db,
    AuthorizationService auth,
    CommunityMembershipService membershipService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<CommunityMembersPayload>>> Index(
        long communityId,
        [FromQuery] string? memberSearch,
        [FromQuery] string? memberRole,
        [FromQuery] int page = 1,
        [FromQuery] int perPage = 15,
        CancellationToken ct = default)
    {
        var user = HttpContext.GetCurrentUser();
        page = Math.Max(1, page);
        perPage = Math.Clamp(perPage, 1, 100);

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
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("Community not found.");

        if (!auth.CanViewCommunityAdmin(user, communityId))
        {
            throw new ForbiddenException("You do not have permission to view members of this community.");
        }

        var ownerCount = await db.CommunityMemberships
            .CountAsync(m => m.CommunityId == communityId && m.Role == CommunityRole.Owner, ct);

        var canManageMembers = auth.CanManageMembers(user, communityId) && row.Community.CanManageMembers();
        var canManageOwners = auth.CanManageOwners(user, communityId);

        var membersQuery = db.CommunityMemberships
            .Include(m => m.User)
            .Where(m => m.CommunityId == communityId);

        if (!string.IsNullOrWhiteSpace(memberSearch))
        {
            var term = memberSearch.Trim().ToLowerInvariant();
            membersQuery = membersQuery.Where(m =>
                m.User.Name.ToLower().Contains(term) || m.User.Email.ToLower().Contains(term));
        }

        if (!string.IsNullOrWhiteSpace(memberRole))
        {
            if (!EnumExtensions.TryParseCommunityRole(memberRole, out var parsedRole))
            {
                throw new DomainException("Role filter must be owner, admin, or member.", "member_role");
            }
            membersQuery = membersQuery.Where(m => m.Role == parsedRole);
        }

        var total = await membersQuery.CountAsync(ct);
        var memberships = await membersQuery
            .OrderBy(m => m.Role == CommunityRole.Owner ? 0 : m.Role == CommunityRole.Admin ? 1 : 2)
            .ThenBy(m => m.Id)
            .Skip((page - 1) * perPage)
            .Take(perPage)
            .ToListAsync(ct);

        var members = memberships.Select(m =>
        {
            var isOwner = m.Role == CommunityRole.Owner;
            var isLastOwner = isOwner && ownerCount <= 1;
            var canModify = canManageMembers && (!isOwner || (canManageOwners && !isLastOwner));

            return new CommunityMemberDto(
                m.Id,
                m.Role.ToApiValue(),
                m.CreatedAt,
                new CommunityMemberUserDto(m.User.Id, m.User.Name, m.User.Email, m.User.Role.ToApiValue()),
                isLastOwner,
                canModify,
                canModify);
        }).ToList();

        var lastPage = Math.Max(1, (int)Math.Ceiling(total / (double)perPage));
        var assignableRoles = canManageOwners
            ? new[] { "owner", "admin", "member" }
            : new[] { "admin", "member" };

        var communityDto = CommunitiesController.MapCommunityDto(
            row.Community, user, row.MembersCount, row.EventsCount, row.RunningSchedulesCount, row.RecurringSchedulesCount);

        var payload = new CommunityMembersPayload(
            communityDto,
            members,
            new PaginationMeta(page, perPage, total, lastPage),
            assignableRoles);

        return Ok(ApiResult.Ok(payload, "Community members retrieved."));
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<CommunityMemberDto>>> Store(
        long communityId,
        [FromBody] AddCommunityMemberRequest req,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        if (!EnumExtensions.TryParseCommunityRole(req.Role, out var role))
        {
            throw new DomainException("Role must be owner, admin, or member.", "role");
        }

        var membership = await membershipService.AddMemberAsync(user, communityId, req.Email, role, ct);
        var dto = new CommunityMemberDto(
            membership.Id,
            membership.Role.ToApiValue(),
            membership.CreatedAt,
            new CommunityMemberUserDto(membership.User.Id, membership.User.Name, membership.User.Email, membership.User.Role.ToApiValue()),
            false,
            true,
            true);

        return StatusCode(StatusCodes.Status201Created, ApiResult.Ok(dto, $"{membership.User.Name} added to the community."));
    }

    [HttpPatch("{membershipId:long}")]
    public async Task<ActionResult<ApiResponse<CommunityMemberDto>>> Update(
        long communityId,
        long membershipId,
        [FromBody] UpdateCommunityMemberRoleRequest req,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        if (!EnumExtensions.TryParseCommunityRole(req.Role, out var role))
        {
            throw new DomainException("Role must be owner, admin, or member.", "role");
        }

        var updated = await membershipService.ChangeRoleAsync(user, communityId, membershipId, role, ct);
        var dto = new CommunityMemberDto(
            updated.Id,
            updated.Role.ToApiValue(),
            updated.CreatedAt,
            new CommunityMemberUserDto(updated.User.Id, updated.User.Name, updated.User.Email, updated.User.Role.ToApiValue()),
            false,
            true,
            true);

        return Ok(ApiResult.Ok(dto, "Member role updated."));
    }

    [HttpDelete("{membershipId:long}")]
    public async Task<ActionResult<ApiResponse<object?>>> Destroy(
        long communityId,
        long membershipId,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        await membershipService.RemoveMemberAsync(user, communityId, membershipId, ct);
        return Ok(ApiResult.OkMessage("Member removed from the community."));
    }
}
