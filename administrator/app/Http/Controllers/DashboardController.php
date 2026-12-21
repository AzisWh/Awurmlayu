<?php

namespace App\Http\Controllers;

use App\Enums\EventStatus;
use App\Enums\RunningScheduleStatus;
use App\Models\Community;
use App\Models\CommunityMembership;
use App\Models\Event;
use App\Models\RecurringSchedule;
use App\Models\RunningSchedule;
use App\Services\ScheduleCommunityScope;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request, ScheduleCommunityScope $scope): Response
    {
        $communities = $scope->forUser($request->user());
        $communityIds = $communities->pluck('id')->all();

        $communitySummaries = Community::query()
            ->whereIn('id', $communityIds)
            ->withCount(['memberships', 'runningSchedules', 'recurringSchedules', 'events'])
            ->orderByRaw('case when archived_at is null then 0 else 1 end')
            ->orderBy('name')
            ->get();

        $activeCommunitiesCount = $communitySummaries->whereNull('archived_at')->count();
        $archivedCommunitiesCount = $communitySummaries->whereNotNull('archived_at')->count();

        $runningSchedulesTotal = RunningSchedule::query()
            ->whereIn('community_id', $communityIds)
            ->count();
        $runningSchedulesUpcoming = RunningSchedule::query()
            ->whereIn('community_id', $communityIds)
            ->where('status', RunningScheduleStatus::Scheduled->value)
            ->where('starts_at', '>=', now())
            ->count();
        $runningSchedulesCompleted = RunningSchedule::query()
            ->whereIn('community_id', $communityIds)
            ->where('status', RunningScheduleStatus::Completed->value)
            ->count();

        $recurringTotal = RecurringSchedule::query()
            ->whereIn('community_id', $communityIds)
            ->count();
        $recurringActive = RecurringSchedule::query()
            ->whereIn('community_id', $communityIds)
            ->where('is_active', true)
            ->count();

        $eventsTotal = Event::query()
            ->whereIn('community_id', $communityIds)
            ->count();
        $eventsPublished = Event::query()
            ->whereIn('community_id', $communityIds)
            ->where('status', EventStatus::Published->value)
            ->count();
        $eventsDraft = Event::query()
            ->whereIn('community_id', $communityIds)
            ->where('status', EventStatus::Draft->value)
            ->count();

        $membersTotal = CommunityMembership::query()
            ->whereIn('community_id', $communityIds)
            ->count();

        return Inertia::render('dashboard', [
            'overview' => [
                'communities' => [
                    'total' => $communitySummaries->count(),
                    'active' => $activeCommunitiesCount,
                    'archived' => $archivedCommunitiesCount,
                    'members_total' => $membersTotal,
                ],
                'running_schedules' => [
                    'total' => $runningSchedulesTotal,
                    'upcoming' => $runningSchedulesUpcoming,
                    'completed' => $runningSchedulesCompleted,
                ],
                'recurring_schedules' => [
                    'total' => $recurringTotal,
                    'active' => $recurringActive,
                    'inactive' => $recurringTotal - $recurringActive,
                ],
                'events' => [
                    'total' => $eventsTotal,
                    'published' => $eventsPublished,
                    'draft' => $eventsDraft,
                ],
            ],
            'community_breakdown' => $communitySummaries
                ->map(fn (Community $community): array => [
                    'id' => $community->id,
                    'name' => $community->name,
                    'is_archived' => $community->isArchived(),
                    'members_count' => $community->memberships_count ?? 0,
                    'running_schedules_count' => $community->running_schedules_count ?? 0,
                    'recurring_schedules_count' => $community->recurring_schedules_count ?? 0,
                    'events_count' => $community->events_count ?? 0,
                ])
                ->values()
                ->all(),
        ]);
    }
}
