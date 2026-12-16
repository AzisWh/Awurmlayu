<?php

namespace App\Models;

use App\Enums\CommunityRole;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** @property CommunityRole $role */
class CommunityMembership extends Model
{
    protected $fillable = ['user_id', 'community_id', 'role'];

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<Community, $this> */
    public function community(): BelongsTo
    {
        return $this->belongsTo(Community::class);
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['role' => CommunityRole::class];
    }
}
