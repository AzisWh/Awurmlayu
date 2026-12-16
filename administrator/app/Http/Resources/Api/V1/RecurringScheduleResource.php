<?php

namespace App\Http\Resources\Api\V1;

use App\Models\RecurringSchedule;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin RecurringSchedule */
class RecurringScheduleResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'community_id' => $this->community_id,
            'title' => $this->title,
            'description' => $this->description,
            'start_time' => substr((string) $this->start_time, 0, 5),
            'duration_minutes' => $this->duration_minutes,
            'location' => $this->location,
            'latitude' => $this->latitude,
            'longitude' => $this->longitude,
            'distance_km' => $this->distance_km,
            'difficulty' => $this->difficulty,
            'frequency' => $this->frequency->value,
            'weekdays' => $this->weekdays,
            'day_of_month' => $this->day_of_month,
            'starts_on' => $this->starts_on->format('Y-m-d'),
            'ends_on' => $this->ends_on?->format('Y-m-d'),
            'timezone' => $this->timezone,
            'is_active' => $this->is_active,
        ];
    }
}
