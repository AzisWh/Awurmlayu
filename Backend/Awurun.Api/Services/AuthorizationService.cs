using Awurun.Api.Data;
using Awurun.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Awurun.Api.Services;

public class AuthorizationService(AppDbContext db)
{
    public void EnsureDashboardAccess(User user)
    {
        if (!user.CanAccessAdminDashboard())
        {
            throw new ForbiddenException("Dashboard access requires an Owner, Admin, or Super Admin role.");
        }
    }

    public bool CanCreateCommunity(User user) =>
        user.IsSuperAdmin
        || user.Role == UserRole.Owner
        || user.CommunityMemberships.Any(m => m.Role == CommunityRole.Owner);

    public bool CanViewCommunityAdmin(User user, long communityId) =>
        user.IsSuperAdmin
        || user.GetCommunityRole(communityId) is CommunityRole.Owner or CommunityRole.Admin;

    public bool CanViewCommunityMobile(User user, long communityId) =>
        user.IsSuperAdmin
        || user.CommunityMemberships.Any(m => m.CommunityId == communityId);

    public bool CanManageCommunity(User user, long communityId) =>
        user.IsSuperAdmin
        || user.GetCommunityRole(communityId) == CommunityRole.Owner;

    public bool CanManageMembers(User user, long communityId) =>
        user.IsSuperAdmin
        || user.GetCommunityRole(communityId) is CommunityRole.Owner or CommunityRole.Admin;

    public bool CanManageOwners(User user, long communityId) =>
        user.IsSuperAdmin
        || user.GetCommunityRole(communityId) == CommunityRole.Owner;

    public bool CanManageCommunityContent(User user, long communityId) =>
        user.IsSuperAdmin
        || user.GetCommunityRole(communityId) is CommunityRole.Owner or CommunityRole.Admin;

    public async Task<List<Community>> GetManagedCommunitiesAsync(User user, CancellationToken ct = default)
    {
        if (user.IsSuperAdmin)
        {
            return await db.Communities.OrderBy(c => c.Name).ToListAsync(ct);
        }

        var managedIds = user.CommunityMemberships
            .Where(m => m.Role is CommunityRole.Owner or CommunityRole.Admin)
            .Select(m => m.CommunityId)
            .ToList();

        return await db.Communities
            .Where(c => managedIds.Contains(c.Id))
            .OrderBy(c => c.Name)
            .ToListAsync(ct);
    }

    public async Task<Community> GetManagedCommunityOrThrowAsync(User user, long communityId, CancellationToken ct = default)
    {
        var community = await db.Communities.FirstOrDefaultAsync(c => c.Id == communityId, ct)
            ?? throw new NotFoundException("Community not found.");

        if (!CanManageCommunityContent(user, community.Id))
        {
            throw new ForbiddenException("You do not have permission to manage this community.");
        }

        return community;
    }

    public async Task<Community> GetMobileCommunityOrThrowAsync(User user, long communityId, CancellationToken ct = default)
    {
        var community = await db.Communities.FirstOrDefaultAsync(c => c.Id == communityId, ct)
            ?? throw new NotFoundException("Community not found.");

        if (!CanViewCommunityMobile(user, community.Id))
        {
            throw new ForbiddenException("You are not a member of this community.");
        }

        if (community.IsArchived)
        {
            throw new NotFoundException("Community not found.");
        }

        return community;
    }
}
