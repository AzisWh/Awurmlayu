<?php

namespace App\Models;

use App\Enums\EventStatus;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $community_id
 * @property string $title
 * @property string $slug
 * @property string|null $description
 * @property string|null $poster_path
 * @property string $location_name
 * @property string|null $location_address
 * @property string|null $latitude
 * @property string|null $longitude
 * @property CarbonImmutable $starts_at
 * @property CarbonImmutable $ends_at
 * @property string $timezone
 * @property CarbonImmutable|null $registration_starts_at
 * @property CarbonImmutable|null $registration_ends_at
 * @property int|null $capacity
 * @property EventStatus $status
 * @property CarbonImmutable|null $published_at
 * @property int|null $created_by
 */
class Event extends Model
{
    protected $fillable = [
        'community_id', 'title', 'slug', 'description', 'poster_path', 'location_name',
        'location_address', 'latitude', 'longitude', 'starts_at', 'ends_at', 'timezone',
        'registration_starts_at', 'registration_ends_at', 'capacity', 'status', 'published_at', 'created_by',
    ];

    /** @return BelongsTo<Community, $this> */
    public function community(): BelongsTo
    {
        return $this->belongsTo(Community::class);
    }

    /** @return BelongsTo<User, $this> */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** @param Builder<static> $query
     * @return Builder<static>
     */
    public function scopeActivePublic(Builder $query): Builder
    {
        return $query
            ->whereIn('status', [EventStatus::Published->value, EventStatus::Cancelled->value])
            ->where('ends_at', '>', now('UTC'));
    }

    public function canBeEdited(): bool
    {
        return in_array($this->status ?? EventStatus::Draft, [EventStatus::Draft, EventStatus::Published], true);
    }

    public function canBePublished(): bool
    {
        return ($this->status ?? EventStatus::Draft) === EventStatus::Draft;
    }

    public function canBeCancelled(): bool
    {
        return $this->status === EventStatus::Published;
    }

    public function canBeCompleted(): bool
    {
        return $this->status === EventStatus::Published;
    }

    public function canBeDeleted(): bool
    {
        return ($this->status ?? EventStatus::Draft) === EventStatus::Draft;
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'starts_at' => 'immutable_datetime',
            'ends_at' => 'immutable_datetime',
            'registration_starts_at' => 'immutable_datetime',
            'registration_ends_at' => 'immutable_datetime',
            'published_at' => 'immutable_datetime',
            'latitude' => 'decimal:7',
            'longitude' => 'decimal:7',
            'status' => EventStatus::class,
        ];
    }
}
