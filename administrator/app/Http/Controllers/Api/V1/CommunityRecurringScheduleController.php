<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\RecurringScheduleIndexRequest;
use App\Http\Resources\Api\V1\RecurringScheduleResource;
use App\Models\Community;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class CommunityRecurringScheduleController extends Controller
{
    public function index(RecurringScheduleIndexRequest $request, Community $community): AnonymousResourceCollection
    {
        Gate::authorize('viewMobile', $community);
        abort_if($community->isArchived(), 404);
        $query = $community->recurringSchedules()->orderBy('title');

        if (! $request->user()->isSuperAdmin() && $request->user()->communityRole($community)?->value === 'member') {
            $query->where('is_active', true);
        } elseif ($request->has('active')) {
            $query->where('is_active', (bool) $request->validated('active'));
        }

        if ($request->validated('search')) {
            $query->where('title', 'like', '%'.$request->validated('search').'%');
        }

        return RecurringScheduleResource::collection($query->paginate(20)->withQueryString())
            ->additional(['success' => true, 'message' => 'Recurring schedules retrieved.']);
    }

    public function show(Community $community, int $recurringSchedule): RecurringScheduleResource
    {
        Gate::authorize('viewMobile', $community);
        abort_if($community->isArchived(), 404);
        $query = $community->recurringSchedules();

        if (! request()->user()->isSuperAdmin() && request()->user()->communityRole($community)?->value === 'member') {
            $query->where('is_active', true);
        }

        return (new RecurringScheduleResource($query->findOrFail($recurringSchedule)))
            ->additional(['success' => true, 'message' => 'Recurring schedule retrieved.']);
    }
}
