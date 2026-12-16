<?php

namespace App\Policies;

use App\Enums\EventStatus;
use App\Models\Community;
use App\Models\Event;
use App\Models\User;
use Illuminate\Support\Facades\Gate;

class EventPolicy
{
    public function viewAny(User $user, Community $community): bool
    {
        return Gate::forUser($user)->allows('view', $community);
    }

    public function view(User $user, Event $event): bool
    {
        return Gate::forUser($user)->allows('view', $event->community);
    }

    public function create(User $user, Community $community): bool
    {
        return Gate::forUser($user)->allows('view', $community);
    }

    public function update(User $user, Event $event): bool
    {
        return Gate::forUser($user)->allows('view', $event->community)
            && in_array($event->status ?? EventStatus::Draft, [EventStatus::Draft, EventStatus::Published], true);
    }

    public function delete(User $user, Event $event): bool
    {
        return Gate::forUser($user)->allows('view', $event->community)
            && ($event->status ?? EventStatus::Draft) === EventStatus::Draft;
    }

    public function publish(User $user, Event $event): bool
    {
        return Gate::forUser($user)->allows('view', $event->community)
            && in_array($event->status ?? EventStatus::Draft, [EventStatus::Draft, EventStatus::Published], true);
    }

    public function cancel(User $user, Event $event): bool
    {
        return Gate::forUser($user)->allows('view', $event->community)
            && $event->status === EventStatus::Published;
    }

    public function complete(User $user, Event $event): bool
    {
        return Gate::forUser($user)->allows('view', $event->community)
            && $event->status === EventStatus::Published;
    }
}
