<?php

namespace App\Models;

use App\Enums\RunningScheduleStatus;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $community_id
 * @property int|null $recurring_schedule_id
 * @property string $title
 * @property string|null $description
 * @property CarbonImmutable $schedule_date
 * @property CarbonImmutable $starts_at
 * @property string $timezone
 * @property int|null $duration_minutes
 * @property string|null $location
 * @property string|null $latitude
 * @property string|null $longitude
 * @property string|null $distance_km
 * @property string|null $difficulty
 * @property RunningScheduleStatus $status
 * @property int|null $created_by
 */
class RunningSchedule extends Model
{
    protected $fillable = [
        'community_id', 'recurring_schedule_id', 'title', 'description', 'schedule_date',
        'starts_at', 'timezone', 'duration_minutes', 'location', 'latitude', 'longitude',
        'distance_km', 'difficulty', 'status', 'created_by',
    ];

    /** @return BelongsTo<Community, $this> */
    public function community(): BelongsTo
    {
        return $this->belongsTo(Community::class);
    }

    /** @return BelongsTo<RecurringSchedule, $this> */
    public function recurringSchedule(): BelongsTo
    {
        return $this->belongsTo(RecurringSchedule::class);
    }

    /** @return BelongsTo<User, $this> */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function canBeEdited(): bool
    {
        return ($this->status ?? RunningScheduleStatus::Scheduled) === RunningScheduleStatus::Scheduled;
    }

    public function canBeCancelled(): bool
    {
        return ($this->status ?? RunningScheduleStatus::Scheduled) === RunningScheduleStatus::Scheduled;
    }

    public function canBeCompleted(): bool
    {
        return ($this->status ?? RunningScheduleStatus::Scheduled) === RunningScheduleStatus::Scheduled;
    }

    public function canBeDeleted(): bool
    {
        return $this->recurring_schedule_id === null
            && ($this->status ?? RunningScheduleStatus::Scheduled) === RunningScheduleStatus::Scheduled
            && $this->starts_at->isFuture();
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'schedule_date' => 'date:Y-m-d',
            'starts_at' => 'immutable_datetime',
            'status' => RunningScheduleStatus::class,
            'latitude' => 'decimal:7',
            'longitude' => 'decimal:7',
            'distance_km' => 'decimal:2',
        ];
    }
}
