<?php

namespace App\Services;

use App\Enums\CommunityRole;
use App\Models\Community;
use App\Models\User;
use Illuminate\Support\Collection;

class ScheduleCommunityScope
{
    /** @return Collection<int, Community> */
    public function forUser(User $user): Collection
    {
        if ($user->isSuperAdmin()) {
            return Community::query()->orderBy('name')->get();
        }

        return $user->communityMemberships()
            ->with('community')
            ->whereIn('role', [CommunityRole::Owner->value, CommunityRole::Admin->value])
            ->get()
            ->pluck('community')
            ->sortBy('name')
            ->values();
    }

    public function get(User $user, int $communityId): Community
    {
        return $this->forUser($user)->firstWhere('id', $communityId) ?? abort(403);
    }
}
