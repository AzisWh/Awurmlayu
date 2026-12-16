<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Community extends Model
{
    protected $fillable = ['name'];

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
}
