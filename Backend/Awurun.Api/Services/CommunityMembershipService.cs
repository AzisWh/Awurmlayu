using Awurun.Api.Data;
using Awurun.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Awurun.Api.Services;

public class CommunityMembershipService(AppDbContext db, AuthorizationService auth)
{
    public async Task<Community> CreateCommunityWithOwnerAsync(
        string name,
        User owner,
        string? description,
        CancellationToken ct = default)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        var community = new Community
        {
            Name = name.Trim(),
            Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim(),
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        db.Communities.Add(community);
        await db.SaveChangesAsync(ct);

        var membership = new CommunityMembership
        {
            CommunityId = community.Id,
            UserId = owner.Id,
            Role = CommunityRole.Owner,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        db.CommunityMemberships.Add(membership);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return community;
    }

    public async Task<CommunityMembership> AddMemberAsync(
        User actor,
        long communityId,
        string email,
        CommunityRole role,
        CancellationToken ct = default)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        var community = await db.Communities.FirstOrDefaultAsync(c => c.Id == communityId, ct)
            ?? throw new NotFoundException("Community not found.");

        if (!auth.CanManageMembers(actor, community.Id))
        {
            throw new ForbiddenException("You do not have permission to manage members of this community.");
        }

        if (role == CommunityRole.Owner && !auth.CanManageOwners(actor, community.Id))
        {
            throw new ForbiddenException("Only community owners can assign the owner role.");
        }

        EnsureMembershipsMutable(community);

        var normalizedEmail = email.Trim().ToLowerInvariant();
        var targetUser = await db.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail, ct)
            ?? throw new DomainException("No registered user was found with this email address.", "email");

        var exists = await db.CommunityMemberships
            .AnyAsync(m => m.CommunityId == community.Id && m.UserId == targetUser.Id, ct);

        if (exists)
        {
            throw new DomainException("This user is already a member of this community.", "email");
        }

        var membership = new CommunityMembership
        {
            CommunityId = community.Id,
            UserId = targetUser.Id,
            Role = role,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        db.CommunityMemberships.Add(membership);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        membership.User = targetUser;
        membership.Community = community;
        return membership;
    }

    public async Task<CommunityMembership> ChangeRoleAsync(
        User actor,
        long communityId,
        long membershipId,
        CommunityRole newRole,
        CancellationToken ct = default)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        var community = await db.Communities.FirstOrDefaultAsync(c => c.Id == communityId, ct)
            ?? throw new NotFoundException("Community not found.");

        var current = await db.CommunityMemberships
            .Include(m => m.User)
            .FirstOrDefaultAsync(m => m.Id == membershipId && m.CommunityId == communityId, ct)
            ?? throw new NotFoundException("Community membership not found.");

        if (!auth.CanManageMembers(actor, community.Id))
        {
            throw new ForbiddenException("You do not have permission to manage members of this community.");
        }

        if ((current.Role == CommunityRole.Owner || newRole == CommunityRole.Owner)
            && !auth.CanManageOwners(actor, community.Id))
        {
            throw new ForbiddenException("Only community owners can modify or assign the owner role.");
        }

        EnsureMembershipsMutable(community);

        if (current.Role == CommunityRole.Owner && newRole != CommunityRole.Owner)
        {
            await EnsureAnotherOwnerRemainsAsync(community.Id, ct);
        }

        current.Role = newRole;
        current.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return current;
    }

    public async Task RemoveMemberAsync(
        User actor,
        long communityId,
        long membershipId,
        CancellationToken ct = default)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        var community = await db.Communities.FirstOrDefaultAsync(c => c.Id == communityId, ct)
            ?? throw new NotFoundException("Community not found.");

        var current = await db.CommunityMemberships
            .FirstOrDefaultAsync(m => m.Id == membershipId && m.CommunityId == communityId, ct)
            ?? throw new NotFoundException("Community membership not found.");

        if (!auth.CanManageMembers(actor, community.Id))
        {
            throw new ForbiddenException("You do not have permission to manage members of this community.");
        }

        if (current.Role == CommunityRole.Owner && !auth.CanManageOwners(actor, community.Id))
        {
            throw new ForbiddenException("Only community owners can remove an owner.");
        }

        EnsureMembershipsMutable(community);

        if (current.Role == CommunityRole.Owner)
        {
            await EnsureAnotherOwnerRemainsAsync(community.Id, ct);
        }

        db.CommunityMemberships.Remove(current);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    private static void EnsureMembershipsMutable(Community community)
    {
        if (!community.CanManageMembers())
        {
            throw new DomainException(
                "Archived communities cannot modify memberships. Restore the community first.",
                "status");
        }
    }

    private async Task EnsureAnotherOwnerRemainsAsync(long communityId, CancellationToken ct)
    {
        var owners = await db.CommunityMemberships
            .CountAsync(m => m.CommunityId == communityId && m.Role == CommunityRole.Owner, ct);

        if (owners <= 1)
        {
            throw new DomainException("A community must retain at least one owner.", "role");
        }
    }
}
