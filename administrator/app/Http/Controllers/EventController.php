<?php

namespace App\Http\Controllers;

use App\Http\Requests\EventIndexRequest;
use App\Http\Requests\StoreEventRequest;
use App\Http\Requests\UpdateEventRequest;
use App\Models\Community;
use App\Models\Event;
use App\Services\EventService;
use App\Services\ScheduleCommunityScope;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EventController extends Controller
{
    public function index(EventIndexRequest $request, ScheduleCommunityScope $scope): Response
    {
        $filters = $request->validated();
        $communities = $scope->forUser($request->user());
        $query = Event::query()->with(['community', 'creator'])
            ->whereIn('community_id', $communities->pluck('id'));

        if (isset($filters['community_id'])) {
            $community = $scope->get($request->user(), (int) $filters['community_id']);
            Gate::authorize('viewAny', [Event::class, $community]);
            $query->where('community_id', $community->id);
        }
        if (isset($filters['search'])) {
            $query->where('title', 'like', '%'.$filters['search'].'%');
        }
        if (isset($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (isset($filters['from'])) {
            $query->whereDate('starts_at', '>=', $filters['from']);
        }
        if (isset($filters['to'])) {
            $query->whereDate('starts_at', '<=', $filters['to']);
        }

        $events = $query->orderByDesc('starts_at')->paginate(15)->withQueryString();
        $events->through(fn (Event $event): array => $this->pageEvent($event));

        return Inertia::render('events/index', [
            'events' => $events,
            'communities' => $communities->map(fn (Community $community): array => ['id' => $community->id, 'name' => $community->name]),
            'filters' => $filters,
        ]);
    }

    public function store(StoreEventRequest $request, ScheduleCommunityScope $scope, EventService $service): RedirectResponse
    {
        $data = $request->validated();
        $community = $scope->get($request->user(), (int) $data['community_id']);
        Gate::authorize('create', [Event::class, $community]);

        try {
            $event = $service->create($community, $request->user(), $data);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['poster' => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Event saved as draft.']);

        return to_route('events.index');
    }

    public function show(Event $event): Response
    {
        Gate::authorize('view', $event);

        return Inertia::render('events/show', ['event' => $this->pageEvent($event->load(['community', 'creator']))]);
    }

    public function edit(Event $event): Response|RedirectResponse
    {
        Gate::authorize('update', $event);

        if (! $event->canBeEdited()) {
            return to_route('events.show', $event)
                ->withErrors(['status' => 'Cancelled or completed events cannot be edited.']);
        }

        return Inertia::render('events/edit', ['event' => $this->pageEvent($event->load(['community', 'creator']))]);
    }

    public function update(UpdateEventRequest $request, Event $event, EventService $service): RedirectResponse
    {
        Gate::authorize('update', $event);

        try {
            $service->update($event, $request->validated());
        } catch (DomainException $exception) {
            $field = $event->refresh()->canBeEdited() ? 'poster' : 'status';

            throw ValidationException::withMessages([$field => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Event updated.']);

        return to_route('events.show', $event);
    }

    public function publish(Event $event, EventService $service): RedirectResponse
    {
        Gate::authorize('publish', $event);

        try {
            $service->publish($event);
        } catch (DomainException $exception) {
            $field = $event->refresh()->canBePublished() ? 'poster' : 'status';

            throw ValidationException::withMessages([$field => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Event published.']);

        return to_route('events.show', $event);
    }

    public function cancel(Event $event, EventService $service): RedirectResponse
    {
        Gate::authorize('cancel', $event);

        try {
            $service->cancel($event);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['status' => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Event cancelled.']);

        return to_route('events.show', $event);
    }

    public function complete(Event $event, EventService $service): RedirectResponse
    {
        Gate::authorize('complete', $event);

        try {
            $service->complete($event);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['status' => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Event marked completed.']);

        return to_route('events.show', $event);
    }

    public function destroy(Event $event, EventService $service): RedirectResponse
    {
        Gate::authorize('delete', $event);

        try {
            $service->delete($event);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['event' => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Draft event deleted.']);

        return to_route('events.index');
    }

    public function poster(Event $event): StreamedResponse
    {
        Gate::authorize('view', $event);
        abort_unless($event->poster_path && Storage::disk('local')->exists($event->poster_path), 404);

        return Storage::disk('local')->response($event->poster_path, null, ['Cache-Control' => 'private, no-store'], 'inline');
    }

    /** @return array<string, mixed> */
    private function pageEvent(Event $event): array
    {
        $event->loadMissing(['community', 'creator']);
        $hasPoster = $event->poster_path !== null && Storage::disk('local')->exists($event->poster_path);

        return [
            'id' => $event->id,
            'community_id' => $event->community_id,
            'community' => ['id' => $event->community->id, 'name' => $event->community->name],
            'title' => $event->title,
            'slug' => $event->slug,
            'description' => $event->description,
            'poster_url' => $hasPoster ? route('events.poster', $event) : null,
            'location_name' => $event->location_name,
            'location_address' => $event->location_address,
            'latitude' => $event->latitude,
            'longitude' => $event->longitude,
            'starts_at' => $event->starts_at->utc()->toIso8601String(),
            'ends_at' => $event->ends_at->utc()->toIso8601String(),
            'starts_at_local' => $event->starts_at->setTimezone($event->timezone)->format('Y-m-d\TH:i'),
            'ends_at_local' => $event->ends_at->setTimezone($event->timezone)->format('Y-m-d\TH:i'),
            'timezone' => $event->timezone,
            'registration_starts_at' => $event->registration_starts_at?->utc()->toIso8601String(),
            'registration_ends_at' => $event->registration_ends_at?->utc()->toIso8601String(),
            'registration_starts_at_local' => $event->registration_starts_at?->setTimezone($event->timezone)->format('Y-m-d\TH:i'),
            'registration_ends_at_local' => $event->registration_ends_at?->setTimezone($event->timezone)->format('Y-m-d\TH:i'),
            'capacity' => $event->capacity,
            'status' => $event->status->value,
            'published_at' => $event->published_at?->toIso8601String(),
            'created_at' => $event->created_at?->toIso8601String(),
            'creator' => $event->creator ? ['id' => $event->creator->id, 'name' => $event->creator->name] : null,
            'can_edit' => Gate::allows('update', $event) && $event->canBeEdited(),
            'can_publish' => Gate::allows('publish', $event) && $event->canBePublished(),
            'can_cancel' => Gate::allows('cancel', $event) && $event->canBeCancelled(),
            'can_complete' => Gate::allows('complete', $event) && $event->canBeCompleted(),
            'can_delete' => Gate::allows('delete', $event) && $event->canBeDeleted(),
        ];
    }
}
