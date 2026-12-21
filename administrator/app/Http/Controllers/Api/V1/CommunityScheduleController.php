<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ScheduleIndexRequest;
use App\Http\Resources\Api\V1\RunningScheduleResource;
use App\Models\Community;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class CommunityScheduleController extends Controller
{
    public function index(ScheduleIndexRequest $request, Community $community): AnonymousResourceCollection
    {
        Gate::authorize('viewMobile', $community);
        abort_if($community->isArchived(), 404);
        $filters = $request->validated();
        $query = $community->runningSchedules()->orderBy('starts_at');

        if (isset($filters['from'])) {
            $query->whereDate('schedule_date', '>=', $filters['from']);
        }
        if (isset($filters['to'])) {
            $query->whereDate('schedule_date', '<=', $filters['to']);
        }
        if (isset($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (($filters['period'] ?? null) === 'upcoming') {
            $query->where('starts_at', '>=', now());
        } elseif (($filters['period'] ?? null) === 'past') {
            $query->where('starts_at', '<', now());
        }

        if (isset($filters['search'])) {
            $query->where('title', 'like', '%'.$filters['search'].'%');
        }

        return RunningScheduleResource::collection($query->paginate(20)->withQueryString())
            ->additional(['success' => true, 'message' => 'Schedules retrieved.']);
    }

    public function show(Community $community, int $schedule): RunningScheduleResource
    {
        Gate::authorize('viewMobile', $community);
        abort_if($community->isArchived(), 404);

        return (new RunningScheduleResource($community->runningSchedules()->findOrFail($schedule)))
            ->additional(['success' => true, 'message' => 'Schedule retrieved.']);
    }
}
