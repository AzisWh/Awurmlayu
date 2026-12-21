using Awurun.Api.Data;
using Awurun.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Awurun.Api.Services;

public class CommunityService(
    AppDbContext db,
    AuthorizationService auth,
    CommunityMembershipService membershipService)
{
    public async Task<Community> CreateAsync(User actor, string name, string? description, CancellationToken ct = default)
    {
        if (!auth.CanCreateCommunity(actor))
        {
            throw new ForbiddenException("Only Owners or Super Admins can create communities.");
        }

        if (string.IsNullOrWhiteSpace(name))
        {
            throw new DomainException("The community name is required.", "name");
        }

        return await membershipService.CreateCommunityWithOwnerAsync(name, actor, description, ct);
    }

    public async Task<Community> UpdateAsync(User actor, long communityId, string name, string? description, CancellationToken ct = default)
    {
        var community = await db.Communities.FirstOrDefaultAsync(c => c.Id == communityId, ct)
            ?? throw new NotFoundException("Community not found.");

        if (!auth.CanManageCommunity(actor, community.Id))
        {
            throw new ForbiddenException("Only community owners can update this community.");
        }

        if (!community.CanBeEdited())
        {
            throw new DomainException("Archived communities cannot be edited. Restore the community first.", "status");
        }

        community.Name = name.Trim();
        community.Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        community.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);
        return community;
    }

    public async Task<Community> ArchiveAsync(User actor, long communityId, CancellationToken ct = default)
    {
        var community = await db.Communities.FirstOrDefaultAsync(c => c.Id == communityId, ct)
            ?? throw new NotFoundException("Community not found.");

        if (!auth.CanManageCommunity(actor, community.Id))
        {
            throw new ForbiddenException("Only community owners can archive this community.");
        }

        if (!community.CanBeArchived())
        {
            throw new DomainException("This community is already archived.", "status");
        }

        community.ArchivedAt = DateTime.UtcNow;
        community.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);
        return community;
    }

    public async Task<Community> RestoreAsync(User actor, long communityId, CancellationToken ct = default)
    {
        var community = await db.Communities.FirstOrDefaultAsync(c => c.Id == communityId, ct)
            ?? throw new NotFoundException("Community not found.");

        if (!auth.CanManageCommunity(actor, community.Id))
        {
            throw new ForbiddenException("Only community owners can restore this community.");
        }

        if (!community.CanBeRestored())
        {
            throw new DomainException("Only archived communities can be restored.", "status");
        }

        community.ArchivedAt = null;
        community.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);
        return community;
    }

    public async Task DeleteAsync(User actor, long communityId, CancellationToken ct = default)
    {
        var community = await db.Communities.FirstOrDefaultAsync(c => c.Id == communityId, ct)
            ?? throw new NotFoundException("Community not found.");

        if (!auth.CanManageCommunity(actor, community.Id))
        {
            throw new ForbiddenException("Only community owners can delete this community.");
        }

        var hasRelated = await db.RunningSchedules.AnyAsync(s => s.CommunityId == communityId, ct)
            || await db.RecurringSchedules.AnyAsync(r => r.CommunityId == communityId, ct)
            || await db.Events.AnyAsync(e => e.CommunityId == communityId, ct);

        if (hasRelated)
        {
            throw new DomainException(
                "Communities with schedules or events cannot be deleted. Archive the community instead.",
                "community");
        }

        db.Communities.Remove(community);
        await db.SaveChangesAsync(ct);
    }
}
