<?php

namespace App\Services;

use App\Enums\CommunityRole;
use App\Models\Community;
use App\Models\CommunityMembership;
use App\Models\User;
use DomainException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class CommunityMembershipService
{
    public function createCommunity(string $name, User $owner): Community
    {
        return DB::transaction(function () use ($name, $owner): Community {
            $community = Community::query()->create(['name' => $name]);
            $community->memberships()->create([
                'user_id' => $owner->id,
                'role' => CommunityRole::Owner,
            ]);

            return $community;
        });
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
                $this->ensureAnotherOwnerRemains($community);
            }

            $current->delete();
        });
    }

    private function ensureAnotherOwnerRemains(Community $community): void
    {
        $owners = $community->memberships()->where('role', CommunityRole::Owner->value)->count();

        if ($owners <= 1) {
            throw new DomainException('A community must retain at least one owner.');
        }
    }
}
