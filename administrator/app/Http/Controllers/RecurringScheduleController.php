<?php

namespace App\Http\Controllers;

use App\Http\Requests\RecurringScheduleIndexRequest;
use App\Http\Requests\RecurringScheduleRequest;
use App\Http\Requests\ToggleRecurringScheduleRequest;
use App\Models\Community;
use App\Models\RecurringSchedule;
use App\Models\RunningSchedule;
use App\Services\RecurringScheduleService;
use App\Services\ScheduleCommunityScope;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class RecurringScheduleController extends Controller
{
    public function index(RecurringScheduleIndexRequest $request, ScheduleCommunityScope $scope): Response
    {
        $filters = $request->validated();
        $communities = $scope->forUser($request->user());
        $query = RecurringSchedule::query()->with('community')->whereIn('community_id', $communities->pluck('id'));

        if (isset($filters['community_id'])) {
            $community = $scope->get($request->user(), (int) $filters['community_id']);
            Gate::authorize('viewAny', [RecurringSchedule::class, $community]);
            $query->where('community_id', $community->id);
        }
        if (isset($filters['search'])) {
            $query->where('title', 'like', '%'.$filters['search'].'%');
        }
        if (isset($filters['active'])) {
            $query->where('is_active', (bool) $filters['active']);
        }
        if (isset($filters['frequency'])) {
            $query->where('frequency', $filters['frequency']);
        }

        return Inertia::render('recurring-schedules/index', [
            'templates' => $query->orderBy('title')->paginate(15)->withQueryString(),
            'communities' => $communities->map(fn (Community $community): array => ['id' => $community->id, 'name' => $community->name]),
            'filters' => $filters,
        ]);
    }

    public function create(ScheduleCommunityScope $scope): Response
    {
        return Inertia::render('recurring-schedules/create', [
            'communities' => $scope->forUser(request()->user())->map(fn (Community $community): array => ['id' => $community->id, 'name' => $community->name]),
            'selectedCommunity' => request('community_id'),
        ]);
    }

    public function store(RecurringScheduleRequest $request, ScheduleCommunityScope $scope, RecurringScheduleService $service): RedirectResponse
    {
        $data = $request->validated();
        $community = $scope->get($request->user(), (int) $data['community_id']);
        Gate::authorize('create', [RecurringSchedule::class, $community]);
        unset($data['community_id']);
        $service->create($community, $request->user(), $data);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Recurring template created. Upcoming occurrences are generated automatically.']);

        return to_route('recurring-schedules.index');
    }

    public function show(RecurringSchedule $recurringSchedule): Response
    {
        Gate::authorize('view', $recurringSchedule);

        return Inertia::render('recurring-schedules/show', [
            'template' => $recurringSchedule->load('community'),
            'occurrences' => $recurringSchedule->occurrences()->orderBy('schedule_date')->paginate(20)->withQueryString()->through(fn (RunningSchedule $schedule): array => [
                'id' => $schedule->id,
                'title' => $schedule->title,
                'schedule_date' => $schedule->schedule_date->format('Y-m-d'),
                'starts_at' => $schedule->starts_at->setTimezone($schedule->timezone)->format('Y-m-d\\TH:i'),
                'status' => $schedule->status->value,
            ]),
        ]);
    }

    public function edit(RecurringSchedule $recurringSchedule): Response
    {
        Gate::authorize('update', $recurringSchedule);

        return Inertia::render('recurring-schedules/edit', ['template' => $recurringSchedule->load('community')]);
    }

    public function update(RecurringScheduleRequest $request, RecurringSchedule $recurringSchedule, RecurringScheduleService $service): RedirectResponse
    {
        Gate::authorize('update', $recurringSchedule);
        $service->update($recurringSchedule, $request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Template updated. Existing occurrences remain unchanged; the new rule applies to future dates not yet generated.']);

        return to_route('recurring-schedules.show', $recurringSchedule);
    }

    public function toggle(ToggleRecurringScheduleRequest $request, RecurringSchedule $recurringSchedule, RecurringScheduleService $service): RedirectResponse
    {
        Gate::authorize('update', $recurringSchedule);
        $data = $request->validated();
        $service->setActive($recurringSchedule, (bool) $data['is_active']);

        Inertia::flash('toast', ['type' => 'success', 'message' => $data['is_active'] ? 'Template activated.' : 'Template deactivated. Existing occurrences were preserved.']);

        return back();
    }
}
