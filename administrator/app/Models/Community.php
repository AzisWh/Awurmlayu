<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Database\Factories\CommunityFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $name
 * @property string|null $description
 * @property CarbonImmutable|null $archived_at
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 * @property-read int|null $memberships_count
 * @property-read int|null $events_count
 * @property-read int|null $running_schedules_count
 * @property-read int|null $recurring_schedules_count
 */
class Community extends Model
{
    /** @use HasFactory<CommunityFactory> */
    use HasFactory;

    protected $fillable = ['name', 'description'];

    /** @return HasMany<CommunityMembership, $this> */
    public function memberships(): HasMany
    {
        return $this->hasMany(CommunityMembership::class);
    }

    /** @return HasMany<RunningSchedule, $this> */
    public function runningSchedules(): HasMany
    {
        return $this->hasMany(RunningSchedule::class);
    }

    /** @return HasMany<RecurringSchedule, $this> */
    public function recurringSchedules(): HasMany
    {
        return $this->hasMany(RecurringSchedule::class);
    }

    /** @return HasMany<Event, $this> */
    public function events(): HasMany
    {
        return $this->hasMany(Event::class);
    }

    public function isArchived(): bool
    {
        return $this->archived_at !== null;
    }

    public function canBeEdited(): bool
    {
        return ! $this->isArchived();
    }

    public function canBeArchived(): bool
    {
        return ! $this->isArchived();
    }

    public function canBeRestored(): bool
    {
        return $this->isArchived();
    }

    public function canManageMembers(): bool
    {
        return ! $this->isArchived();
    }

    public function hasOperationalHistory(): bool
    {
        $eventsCount = $this->events_count ?? $this->events()->count();
        $schedulesCount = $this->running_schedules_count ?? $this->runningSchedules()->count();
        $recurringCount = $this->recurring_schedules_count ?? $this->recurringSchedules()->count();

        return $eventsCount > 0 || $schedulesCount > 0 || $recurringCount > 0;
    }

    public function canBeDeleted(): bool
    {
        return ! $this->hasOperationalHistory();
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'archived_at' => 'immutable_datetime',
        ];
    }
}
