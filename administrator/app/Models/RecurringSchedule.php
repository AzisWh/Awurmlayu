<?php

namespace App\Models;

use App\Enums\RecurrenceFrequency;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property int $community_id
 * @property string $title
 * @property string|null $description
 * @property string $start_time
 * @property int|null $duration_minutes
 * @property string|null $location
 * @property string|null $latitude
 * @property string|null $longitude
 * @property string|null $distance_km
 * @property string|null $difficulty
 * @property RecurrenceFrequency $frequency
 * @property array<int, int>|null $weekdays
 * @property int|null $day_of_month
 * @property CarbonImmutable $starts_on
 * @property CarbonImmutable|null $ends_on
 * @property string $timezone
 * @property bool $is_active
 * @property int|null $created_by
 */
class RecurringSchedule extends Model
{
    protected $fillable = [
        'community_id', 'title', 'description', 'start_time', 'duration_minutes', 'location',
        'latitude', 'longitude', 'distance_km', 'difficulty', 'frequency', 'weekdays',
        'day_of_month', 'starts_on', 'ends_on', 'timezone', 'is_active', 'created_by',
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

    /** @return HasMany<RunningSchedule, $this> */
    public function occurrences(): HasMany
    {
        return $this->hasMany(RunningSchedule::class);
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'frequency' => RecurrenceFrequency::class,
            'weekdays' => 'array',
            'starts_on' => 'date:Y-m-d',
            'ends_on' => 'date:Y-m-d',
            'is_active' => 'boolean',
            'latitude' => 'decimal:7',
            'longitude' => 'decimal:7',
            'distance_km' => 'decimal:2',
        ];
    }
}
