<?php

namespace App\Models;

use App\Enums\CommunityRole;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Fortify\Contracts\PasskeyUser;
use Laravel\Fortify\PasskeyAuthenticatable;
use Laravel\Fortify\TwoFactorAuthenticatable;
use Laravel\Sanctum\HasApiTokens;
use Laravel\Sanctum\PersonalAccessToken;
use Laravel\Sanctum\TransientToken;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['name', 'email', 'password'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable implements MustVerifyEmail, PasskeyUser
{
    /** @use HasApiTokens<PersonalAccessToken|TransientToken> */
    use HasApiTokens;

    /** @use HasFactory<UserFactory> */
    use HasFactory;

    use Notifiable, PasskeyAuthenticatable, TwoFactorAuthenticatable;

    /** @return HasMany<CommunityMembership, $this> */
    public function communityMemberships(): HasMany
    {
        return $this->hasMany(CommunityMembership::class)->orderBy('community_id');
    }

    /** @return HasMany<Event, $this> */
    public function createdEvents(): HasMany
    {
        return $this->hasMany(Event::class, 'created_by');
    }

    public function isSuperAdmin(): bool
    {
        return (bool) $this->is_super_admin;
    }

    public function canAccessAdminDashboard(): bool
    {
        return $this->isSuperAdmin() || $this->communityMemberships()
            ->whereIn('role', [CommunityRole::Owner->value, CommunityRole::Admin->value])
            ->exists();
    }

    public function communityRole(Community $community): ?CommunityRole
    {
        return $this->communityMemberships()
            ->whereBelongsTo($community)
            ->first()?->role;
    }

    /** @return array<string, mixed> */
    public function authorizationContext(bool $adminOnly = false, bool $activeOnly = false): array
    {
        $memberships = $this->communityMemberships()->with('community:id,name,archived_at');

        if ($adminOnly) {
            $memberships->whereIn('role', [CommunityRole::Owner->value, CommunityRole::Admin->value]);
        }

        if ($activeOnly) {
            $memberships->whereHas('community', fn ($query) => $query->whereNull('archived_at'));
        }

        return [
            'is_super_admin' => $this->isSuperAdmin(),
            'global_role' => $this->isSuperAdmin() ? 'super_admin' : null,
            'community_memberships' => $memberships
                ->get()
                ->map(fn (CommunityMembership $membership): array => [
                    'id' => $membership->id,
                    'community_id' => $membership->community->id,
                    'community_name' => $membership->community->name,
                    'role' => $membership->role->value,
                    'joined_at' => $membership->created_at?->toIso8601String(),
                    'community' => [
                        'id' => $membership->community->id,
                        'name' => $membership->community->name,
                    ],
                ])
                ->all(),
        ];
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'is_super_admin' => 'boolean',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
        ];
    }
}
