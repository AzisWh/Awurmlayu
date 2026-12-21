<?php

namespace App\Policies;

use App\Enums\CommunityRole;
use App\Models\Community;
use App\Models\User;

class CommunityPolicy
{
    public function before(User $user, string $ability): ?bool
    {
        return $user->isSuperAdmin() ? true : null;
    }

    public function viewAny(User $user): bool
    {
        return $user->communityMemberships()
            ->whereIn('role', [CommunityRole::Owner->value, CommunityRole::Admin->value])
            ->exists();
    }

    public function create(User $user): bool
    {
        return $user->communityMemberships()
            ->where('role', CommunityRole::Owner->value)
            ->exists();
    }

    public function view(User $user, Community $community): bool
    {
        return in_array($user->communityRole($community), [CommunityRole::Owner, CommunityRole::Admin], true);
    }

    public function viewMobile(User $user, Community $community): bool
    {
        return $user->communityMemberships()->whereBelongsTo($community)->exists();
    }

    public function manageMembers(User $user, Community $community): bool
    {
        return in_array($user->communityRole($community), [CommunityRole::Owner, CommunityRole::Admin], true);
    }

    public function manageOwners(User $user, Community $community): bool
    {
        return $user->communityRole($community) === CommunityRole::Owner;
    }

    public function update(User $user, Community $community): bool
    {
        return $user->communityRole($community) === CommunityRole::Owner;
    }

    public function archive(User $user, Community $community): bool
    {
        return $user->communityRole($community) === CommunityRole::Owner;
    }

    public function delete(User $user, Community $community): bool
    {
        return $user->communityRole($community) === CommunityRole::Owner;
    }
}
