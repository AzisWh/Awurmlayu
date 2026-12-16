<?php

namespace App\Policies;

use App\Models\Community;
use App\Models\RecurringSchedule;
use App\Models\User;
use Illuminate\Support\Facades\Gate;

class RecurringSchedulePolicy
{
    public function viewAny(User $user, Community $community): bool
    {
        return Gate::forUser($user)->allows('view', $community);
    }

    public function view(User $user, RecurringSchedule $schedule): bool
    {
        return Gate::forUser($user)->allows('view', $schedule->community);
    }

    public function create(User $user, Community $community): bool
    {
        return Gate::forUser($user)->allows('view', $community);
    }

    public function update(User $user, RecurringSchedule $schedule): bool
    {
        return Gate::forUser($user)->allows('view', $schedule->community);
    }
}
