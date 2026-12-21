<?php

namespace App\Services;

use App\Enums\CommunityRole;
use App\Models\Community;
use App\Models\CommunityMembership;
use App\Models\User;
use DomainException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class CommunityMembershipService
{
    public function createCommunity(string $name, User $owner, ?string $description = null): Community
    {
        return DB::transaction(function () use ($name, $owner, $description): Community {
            $community = Community::query()->create([
                'name' => $name,
                'description' => $description,
            ]);
            $community->memberships()->create([
                'user_id' => $owner->id,
                'role' => CommunityRole::Owner,
            ]);

            return $community->refresh();
        });
    }

    public function addMember(User $actor, Community $community, User $user, CommunityRole $role): CommunityMembership
    {
        try {
            return DB::transaction(function () use ($actor, $community, $user, $role): CommunityMembership {
                $lockedCommunity = Community::query()->whereKey($community->id)->lockForUpdate()->firstOrFail();

                Gate::forUser($actor)->authorize('manageMembers', $lockedCommunity);

                if ($role === CommunityRole::Owner) {
                    Gate::forUser($actor)->authorize('manageOwners', $lockedCommunity);
                }

                $this->ensureMembershipsMutable($lockedCommunity);

                if ($lockedCommunity->memberships()->where('user_id', $user->id)->exists()) {
                    throw new DomainException('This user is already a member of this community.');
                }

                return $lockedCommunity->memberships()->create([
                    'user_id' => $user->id,
                    'role' => $role,
                ]);
            });
        } catch (UniqueConstraintViolationException) {
            throw new DomainException('This user is already a member of this community.');
        }
    }

    public function changeRole(User $actor, CommunityMembership $membership, CommunityRole $role): CommunityMembership
    {
        return DB::transaction(function () use ($actor, $membership, $role): CommunityMembership {
            $community = Community::query()->whereKey($membership->community_id)->lockForUpdate()->firstOrFail();
            $current = CommunityMembership::query()
                ->whereKey($membership->id)
                ->whereBelongsTo($community)
                ->lockForUpdate()
                ->firstOrFail();

            Gate::forUser($actor)->authorize('manageMembers', $community);

            if ($current->role === CommunityRole::Owner || $role === CommunityRole::Owner) {
                Gate::forUser($actor)->authorize('manageOwners', $community);
            }

            $this->ensureMembershipsMutable($community);

            if ($current->role === CommunityRole::Owner && $role !== CommunityRole::Owner) {
                $this->ensureAnotherOwnerRemains($community);
            }

            $current->role = $role;
            $current->save();

            return $current;
        });
    }

    public function remove(User $actor, CommunityMembership $membership): void
    {
        DB::transaction(function () use ($actor, $membership): void {
            $community = Community::query()->whereKey($membership->community_id)->lockForUpdate()->firstOrFail();
            $current = CommunityMembership::query()
                ->whereKey($membership->id)
                ->whereBelongsTo($community)
                ->lockForUpdate()
                ->firstOrFail();

            Gate::forUser($actor)->authorize('manageMembers', $community);

            if ($current->role === CommunityRole::Owner) {
                Gate::forUser($actor)->authorize('manageOwners', $community);
            }

            $this->ensureMembershipsMutable($community);

            if ($current->role === CommunityRole::Owner) {
                $this->ensureAnotherOwnerRemains($community);
            }

            $current->delete();
        });
    }

    private function ensureMembershipsMutable(Community $community): void
    {
        if (! $community->canManageMembers()) {
            throw new DomainException('Archived communities cannot modify memberships. Restore the community first.');
        }
    }

    private function ensureAnotherOwnerRemains(Community $community): void
    {
        $owners = $community->memberships()->where('role', CommunityRole::Owner->value)->count();

        if ($owners <= 1) {
            throw new DomainException('A community must retain at least one owner.');
        }
    }
}
