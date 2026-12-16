<?php

namespace App\Policies;

use App\Enums\RunningScheduleStatus;
use App\Models\Community;
use App\Models\RunningSchedule;
use App\Models\User;
use Illuminate\Support\Facades\Gate;

class RunningSchedulePolicy
{
    public function viewAny(User $user, Community $community): bool
    {
        return Gate::forUser($user)->allows('view', $community);
    }

    public function view(User $user, RunningSchedule $schedule): bool
    {
        return Gate::forUser($user)->allows('view', $schedule->community);
    }

    public function create(User $user, Community $community): bool
    {
        return Gate::forUser($user)->allows('view', $community);
    }

    public function update(User $user, RunningSchedule $schedule): bool
    {
        return Gate::forUser($user)->allows('view', $schedule->community)
            && $schedule->status === RunningScheduleStatus::Scheduled;
    }

    public function cancel(User $user, RunningSchedule $schedule): bool
    {
        return Gate::forUser($user)->allows('view', $schedule->community);
    }

    public function delete(User $user, RunningSchedule $schedule): bool
    {
        return Gate::forUser($user)->allows('view', $schedule->community)
            && $schedule->recurring_schedule_id === null
            && $schedule->status === RunningScheduleStatus::Scheduled
            && $schedule->starts_at->isFuture();
    }
}
