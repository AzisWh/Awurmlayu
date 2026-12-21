<?php

namespace App\Policies;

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
        return Gate::forUser($user)->allows('view', $event->community);
    }

    public function delete(User $user, Event $event): bool
    {
        return Gate::forUser($user)->allows('view', $event->community);
    }

    public function publish(User $user, Event $event): bool
    {
        return Gate::forUser($user)->allows('view', $event->community);
    }

    public function cancel(User $user, Event $event): bool
    {
        return Gate::forUser($user)->allows('view', $event->community);
    }

    public function complete(User $user, Event $event): bool
    {
        return Gate::forUser($user)->allows('view', $event->community);
    }
}
