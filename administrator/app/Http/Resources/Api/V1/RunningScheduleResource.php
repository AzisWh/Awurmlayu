<?php

namespace App\Http\Resources\Api\V1;

use App\Models\RunningSchedule;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin RunningSchedule */
class RunningScheduleResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'community_id' => $this->community_id,
            'recurring_schedule_id' => $this->recurring_schedule_id,
            'title' => $this->title,
            'description' => $this->description,
            'schedule_date' => $this->schedule_date->format('Y-m-d'),
            'starts_at' => $this->starts_at->toIso8601String(),
            'timezone' => $this->timezone,
            'duration_minutes' => $this->duration_minutes,
            'location' => $this->location,
            'latitude' => $this->latitude,
            'longitude' => $this->longitude,
            'distance_km' => $this->distance_km,
            'difficulty' => $this->difficulty,
            'status' => $this->status->value,
        ];
    }
}
