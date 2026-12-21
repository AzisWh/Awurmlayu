<?php

namespace App\Http\Resources\Api\V1;

use App\Models\Community;
use App\Models\CommunityMembership;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Community */
class CommunityResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $user = $request->user();
        $membership = null;

        if ($user !== null) {
            $membership = $this->relationLoaded('memberships')
                ? $this->memberships->firstWhere('user_id', $user->id)
                : $this->memberships()->where('user_id', $user->id)->first();
        }

        return [
            'id' => $this->id,
            'name' => $this->name,
            'description' => $this->description,
            'members_count' => $this->memberships_count ?? 0,
            'membership' => $membership instanceof CommunityMembership ? [
                'role' => $membership->role->value,
                'joined_at' => $membership->created_at?->toIso8601String(),
            ] : null,
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
