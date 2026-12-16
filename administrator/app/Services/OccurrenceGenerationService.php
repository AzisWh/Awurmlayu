<?php

namespace App\Services;

use App\Enums\RecurrenceFrequency;
use App\Models\RecurringSchedule;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class OccurrenceGenerationService
{
    public function generate(RecurringSchedule $template, ?int $horizonDays = null): int
    {
        if (! $template->is_active) {
            return 0;
        }

        $horizonDays = max(1, $horizonDays ?? config('schedules.generation_horizon_days', 30));
        $timezone = $template->timezone;
        $today = CarbonImmutable::now($timezone)->startOfDay();
        $lastDay = $today->addDays($horizonDays - 1);
        $start = CarbonImmutable::parse($template->starts_on->format('Y-m-d'), $timezone)->startOfDay()->max($today);
        $end = $template->ends_on
            ? CarbonImmutable::parse($template->ends_on->format('Y-m-d'), $timezone)->startOfDay()->min($lastDay)
            : $lastDay;

        if ($start->greaterThan($end)) {
            return 0;
        }

        $rows = [];
        for ($date = $start; $date->lessThanOrEqualTo($end); $date = $date->addDay()) {
            if (! $this->matches($template, $date)) {
                continue;
            }

            $localDate = $date->toDateString();
            $rows[] = [
                'community_id' => $template->community_id,
                'recurring_schedule_id' => $template->id,
                'title' => $template->title,
                'description' => $template->description,
                'schedule_date' => $localDate,
                'starts_at' => CarbonImmutable::parse($localDate.' '.$template->start_time, $timezone)->utc()->toDateTimeString(),
                'timezone' => $timezone,
                'duration_minutes' => $template->duration_minutes,
                'location' => $template->location,
                'latitude' => $template->latitude,
                'longitude' => $template->longitude,
                'distance_km' => $template->distance_km,
                'difficulty' => $template->difficulty,
                'status' => 'scheduled',
                'created_by' => $template->created_by,
                'created_at' => now(),
                'updated_at' => now(),
            ];
        }

        return DB::table('running_schedules')->insertOrIgnore($rows);
    }

    private function matches(RecurringSchedule $template, CarbonImmutable $date): bool
    {
        return match ($template->frequency) {
            RecurrenceFrequency::Daily => true,
            RecurrenceFrequency::Weekly => in_array($date->dayOfWeekIso, $template->weekdays ?? [], true),
            RecurrenceFrequency::Monthly => $date->day === $template->day_of_month,
        };
    }
}
