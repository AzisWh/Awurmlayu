<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\CommunityIndexRequest;
use App\Http\Resources\Api\V1\CommunityResource;
use App\Models\Community;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class CommunityController extends Controller
{
    public function index(CommunityIndexRequest $request): AnonymousResourceCollection
    {
        $user = $request->user();
        $filters = $request->validated();
        $perPage = isset($filters['per_page']) ? (int) $filters['per_page'] : 15;

        $query = Community::query()
            ->whereNull('archived_at')
            ->withCount('memberships')
            ->with(['memberships' => fn ($membershipQuery) => $membershipQuery->where('user_id', $user->id)]);

        if (! $user->isSuperAdmin()) {
            $query->whereHas('memberships', fn ($membershipQuery) => $membershipQuery->where('user_id', $user->id));
        }

        if (isset($filters['search']) && $filters['search'] !== '') {
            $query->where('name', 'like', '%'.$filters['search'].'%');
        }

        return CommunityResource::collection($query->orderBy('name')->paginate($perPage)->withQueryString())
            ->additional([
                'success' => true,
                'message' => 'Communities retrieved.',
            ]);
    }

    public function show(Request $request, Community $community): CommunityResource
    {
        Gate::authorize('viewMobile', $community);
        abort_if($community->isArchived(), 404);

        $user = $request->user();
        $community->loadCount('memberships');
        $community->load(['memberships' => fn ($membershipQuery) => $membershipQuery->where('user_id', $user->id)]);

        return (new CommunityResource($community))
            ->additional([
                'success' => true,
                'message' => 'Community retrieved.',
            ]);
    }
}
