<?php

namespace App\Http\Controllers;

use App\Http\Requests\ScheduleIndexRequest;
use App\Http\Requests\StoreRunningScheduleRequest;
use App\Http\Requests\UpdateRunningScheduleRequest;
use App\Models\Community;
use App\Models\RunningSchedule;
use App\Services\RunningScheduleService;
use App\Services\ScheduleCommunityScope;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class RunningScheduleController extends Controller
{
    public function index(ScheduleIndexRequest $request, ScheduleCommunityScope $scope): Response
    {
        $filters = $request->validated();
        $communities = $scope->forUser($request->user());
        $query = RunningSchedule::query()->with('community')->whereIn('community_id', $communities->pluck('id'));

        if (isset($filters['community_id'])) {
            $community = $scope->get($request->user(), (int) $filters['community_id']);
            Gate::authorize('viewAny', [RunningSchedule::class, $community]);
            $query->where('community_id', $community->id);
        }
        if (isset($filters['search'])) {
            $query->where('title', 'like', '%'.$filters['search'].'%');
        }
        if (isset($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (isset($filters['from'])) {
            $query->whereDate('schedule_date', '>=', $filters['from']);
        }
        if (isset($filters['to'])) {
            $query->whereDate('schedule_date', '<=', $filters['to']);
        }
        if (($filters['period'] ?? null) === 'upcoming') {
            $query->where('starts_at', '>=', now());
        } elseif (($filters['period'] ?? null) === 'past') {
            $query->where('starts_at', '<', now());
        }

        $page = $query->orderByDesc('starts_at')->paginate(15)->withQueryString();
        $page->through(fn (RunningSchedule $schedule): array => $this->pageSchedule($schedule));

        return Inertia::render('schedules/index', [
            'schedules' => $page,
            'communities' => $communities->map(fn (Community $community): array => ['id' => $community->id, 'name' => $community->name]),
            'filters' => $filters,
        ]);
    }

    public function create(ScheduleCommunityScope $scope): Response
    {
        return Inertia::render('schedules/create', [
            'communities' => $scope->forUser(request()->user())->map(fn (Community $community): array => ['id' => $community->id, 'name' => $community->name]),
            'selectedCommunity' => request('community_id'),
        ]);
    }

    public function store(StoreRunningScheduleRequest $request, ScheduleCommunityScope $scope, RunningScheduleService $service): RedirectResponse
    {
        $data = $request->validated();
        $community = $scope->get($request->user(), (int) $data['community_id']);
        Gate::authorize('create', [RunningSchedule::class, $community]);
        unset($data['community_id']);
        $service->create($community, $request->user(), $data);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Running schedule created.']);

        return to_route('schedules.index');
    }

    public function show(RunningSchedule $schedule): Response
    {
        Gate::authorize('view', $schedule);

        return Inertia::render('schedules/show', ['schedule' => $this->pageSchedule($schedule->load('community'))]);
    }

    public function edit(RunningSchedule $schedule): Response|RedirectResponse
    {
        Gate::authorize('update', $schedule);

        if (! $schedule->canBeEdited()) {
            return to_route('schedules.show', $schedule)
                ->withErrors(['status' => 'Cancelled or completed schedules cannot be edited.']);
        }

        return Inertia::render('schedules/edit', ['schedule' => $this->pageSchedule($schedule->load('community'))]);
    }

    public function update(UpdateRunningScheduleRequest $request, RunningSchedule $schedule, RunningScheduleService $service): RedirectResponse
    {
        Gate::authorize('update', $schedule);
        try {
            $service->update($schedule, $request->validated());
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['status' => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Running schedule updated.']);

        return to_route('schedules.show', $schedule);
    }

    public function cancel(RunningSchedule $schedule, RunningScheduleService $service): RedirectResponse
    {
        Gate::authorize('cancel', $schedule);
        try {
            $service->cancel($schedule);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['status' => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Running schedule cancelled.']);

        return back();
    }

    public function complete(RunningSchedule $schedule, RunningScheduleService $service): RedirectResponse
    {
        Gate::authorize('complete', $schedule);
        try {
            $service->complete($schedule);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['status' => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Running schedule marked completed.']);

        return back();
    }

    public function destroy(RunningSchedule $schedule, RunningScheduleService $service): RedirectResponse
    {
        Gate::authorize('delete', $schedule);
        try {
            $service->deleteSafely($schedule);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['schedule' => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'One-time schedule deleted.']);

        return to_route('schedules.index');
    }

    /** @return array<string, mixed> */
    private function pageSchedule(RunningSchedule $schedule): array
    {
        return [
            'id' => $schedule->id,
            'community_id' => $schedule->community_id,
            'community' => ['id' => $schedule->community->id, 'name' => $schedule->community->name],
            'recurring_schedule_id' => $schedule->recurring_schedule_id,
            'title' => $schedule->title,
            'description' => $schedule->description,
            'schedule_date' => $schedule->schedule_date->format('Y-m-d'),
            'starts_at' => $schedule->starts_at->setTimezone($schedule->timezone)->format('Y-m-d\\TH:i'),
            'timezone' => $schedule->timezone,
            'duration_minutes' => $schedule->duration_minutes,
            'location' => $schedule->location,
            'latitude' => $schedule->latitude,
            'longitude' => $schedule->longitude,
            'distance_km' => $schedule->distance_km,
            'difficulty' => $schedule->difficulty,
            'status' => $schedule->status->value,
            'period' => $schedule->starts_at->isFuture() ? 'upcoming' : 'past',
            'can_delete' => Gate::allows('delete', $schedule) && $schedule->canBeDeleted(),
        ];
    }
}
