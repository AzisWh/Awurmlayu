<?php

namespace App\Services;

use App\Enums\RunningScheduleStatus;
use App\Models\Community;
use App\Models\RunningSchedule;
use App\Models\User;
use Carbon\CarbonImmutable;
use DomainException;

class RunningScheduleService
{
    /** @param array<string, mixed> $data */
    public function create(Community $community, User $creator, array $data): RunningSchedule
    {
        return $community->runningSchedules()->create($this->attributes($data) + [
            'created_by' => $creator->id,
        ]);
    }

    /** @param array<string, mixed> $data */
    public function update(RunningSchedule $schedule, array $data): RunningSchedule
    {
        if ($schedule->status !== RunningScheduleStatus::Scheduled) {
            throw new DomainException('Cancelled or completed schedules cannot be edited.');
        }

        $schedule->fill($this->attributes($data, $schedule->schedule_date->format('Y-m-d')));
        $schedule->save();

        return $schedule->refresh();
    }

    public function cancel(RunningSchedule $schedule): RunningSchedule
    {
        if ($schedule->status !== RunningScheduleStatus::Scheduled) {
            throw new DomainException('Only scheduled activities can be cancelled.');
        }

        $schedule->status = RunningScheduleStatus::Cancelled;
        $schedule->save();

        return $schedule->refresh();
    }

    public function complete(RunningSchedule $schedule): RunningSchedule
    {
        if ($schedule->status !== RunningScheduleStatus::Scheduled) {
            throw new DomainException('Only scheduled activities can be marked completed.');
        }

        $schedule->status = RunningScheduleStatus::Completed;
        $schedule->save();

        return $schedule->refresh();
    }

    public function deleteSafely(RunningSchedule $schedule): void
    {
        if ($schedule->recurring_schedule_id !== null || $schedule->status !== RunningScheduleStatus::Scheduled || ! $schedule->starts_at->isFuture()) {
            throw new DomainException('Only future one-time scheduled activities can be deleted.');
        }

        $schedule->delete();
    }

    /** @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    private function attributes(array $data, ?string $defaultDate = null): array
    {
        $timezone = $data['timezone'];
        $date = $data['schedule_date'] ?? $defaultDate;
        $start = CarbonImmutable::parse(($date ?: now($timezone)->toDateString()).' '.$data['start_time'], $timezone);

        unset($data['schedule_date'], $data['start_time']);

        return [...$data, 'schedule_date' => $date, 'starts_at' => $start->utc()->toDateTimeString()];
    }
}
