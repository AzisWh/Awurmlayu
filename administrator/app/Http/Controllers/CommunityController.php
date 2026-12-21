<?php

namespace App\Http\Controllers;

use App\Enums\CommunityRole;
use App\Http\Requests\CommunityIndexRequest;
use App\Http\Requests\CommunityMemberIndexRequest;
use App\Http\Requests\StoreCommunityRequest;
use App\Http\Requests\UpdateCommunityRequest;
use App\Models\Community;
use App\Models\CommunityMembership;
use App\Models\User;
use App\Services\CommunityService;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CommunityController extends Controller
{
    public function index(CommunityIndexRequest $request): Response
    {
        Gate::authorize('viewAny', Community::class);

        $user = $request->user();
        $filters = $request->validated();

        $query = Community::query()
            ->withCount(['memberships', 'events', 'runningSchedules', 'recurringSchedules'])
            ->with(['memberships' => fn ($membershipQuery) => $membershipQuery->where('user_id', $user->id)]);

        if (! $user->isSuperAdmin()) {
            $query->whereHas('memberships', function ($membershipQuery) use ($user): void {
                $membershipQuery
                    ->where('user_id', $user->id)
                    ->whereIn('role', [CommunityRole::Owner->value, CommunityRole::Admin->value]);
            });
        }

        if (isset($filters['search']) && $filters['search'] !== '') {
            $query->where('name', 'like', '%'.$filters['search'].'%');
        }

        if (($filters['status'] ?? null) === 'active') {
            $query->whereNull('archived_at');
        } elseif (($filters['status'] ?? null) === 'archived') {
            $query->whereNotNull('archived_at');
        }

        $communities = $query
            ->orderByRaw('case when archived_at is null then 0 else 1 end')
            ->orderBy('name')
            ->paginate(15)
            ->withQueryString();

        $communities->through(fn (Community $community): array => $this->pageCommunity($community, $user));

        return Inertia::render('communities/index', [
            'communities' => $communities,
            'filters' => $filters,
            'can_create' => Gate::allows('create', Community::class),
        ]);
    }

    public function store(StoreCommunityRequest $request, CommunityService $service): RedirectResponse
    {
        Gate::authorize('create', Community::class);

        $data = $request->validated();
        $service->create(
            $request->user(),
            (string) $data['name'],
            isset($data['description']) ? (string) $data['description'] : null,
        );

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Community created.']);

        return to_route('communities.index');
    }

    public function show(CommunityMemberIndexRequest $request, Community $community): Response
    {
        Gate::authorize('view', $community);

        $user = $request->user();
        $filters = $request->validated();

        $community->loadCount(['memberships', 'events', 'runningSchedules', 'recurringSchedules']);
        $community->load(['memberships' => fn ($query) => $query->where('user_id', $user->id)]);

        $ownerCount = $community->memberships()
            ->where('role', CommunityRole::Owner->value)
            ->count();

        $canManageMembers = Gate::allows('manageMembers', $community) && $community->canManageMembers();
        $canManageOwners = Gate::allows('manageOwners', $community);

        $membersQuery = $community->memberships()
            ->with('user:id,name,email,email_verified_at');

        if (isset($filters['member_search']) && $filters['member_search'] !== '') {
            $search = $filters['member_search'];
            $membersQuery->whereHas('user', function ($userQuery) use ($search): void {
                $userQuery
                    ->where('name', 'like', '%'.$search.'%')
                    ->orWhere('email', 'like', '%'.$search.'%');
            });
        }

        if (isset($filters['member_role']) && $filters['member_role'] !== '') {
            $membersQuery->where('role', $filters['member_role']);
        }

        $members = $membersQuery
            ->orderByRaw("case role when 'owner' then 0 when 'admin' then 1 else 2 end")
            ->orderBy('id')
            ->paginate(15)
            ->withQueryString();

        $members->through(function (CommunityMembership $membership) use ($canManageMembers, $canManageOwners, $ownerCount): array {
            $isOwner = $membership->role === CommunityRole::Owner;
            $isLastOwner = $isOwner && $ownerCount <= 1;

            return [
                'id' => $membership->id,
                'role' => $membership->role->value,
                'created_at' => $membership->created_at?->toIso8601String(),
                'user' => [
                    'id' => $membership->user->id,
                    'name' => $membership->user->name,
                    'email' => $membership->user->email,
                ],
                'is_last_owner' => $isLastOwner,
                'can_change_role' => $canManageMembers && (! $isOwner || ($canManageOwners && ! $isLastOwner)),
                'can_remove' => $canManageMembers && (! $isOwner || ($canManageOwners && ! $isLastOwner)),
            ];
        });

        return Inertia::render('communities/show', [
            'community' => $this->pageCommunity($community, $user),
            'members' => $members,
            'member_filters' => $filters,
            'assignable_roles' => $canManageOwners
                ? [CommunityRole::Owner->value, CommunityRole::Admin->value, CommunityRole::Member->value]
                : [CommunityRole::Admin->value, CommunityRole::Member->value],
        ]);
    }

    public function edit(Request $request, Community $community): Response|RedirectResponse
    {
        Gate::authorize('update', $community);

        if (! $community->canBeEdited()) {
            return to_route('communities.show', $community)
                ->withErrors(['status' => 'Archived communities cannot be edited. Restore the community first.']);
        }

        $community->loadCount(['memberships', 'events', 'runningSchedules', 'recurringSchedules']);
        $community->load(['memberships' => fn ($query) => $query->where('user_id', $request->user()->id)]);

        return Inertia::render('communities/edit', [
            'community' => $this->pageCommunity($community, $request->user()),
        ]);
    }

    public function update(UpdateCommunityRequest $request, Community $community, CommunityService $service): RedirectResponse
    {
        Gate::authorize('update', $community);

        $data = $request->validated();

        try {
            $service->update(
                $request->user(),
                $community,
                (string) $data['name'],
                isset($data['description']) ? (string) $data['description'] : null,
            );
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['status' => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Community updated.']);

        return to_route('communities.show', $community);
    }

    public function archive(Request $request, Community $community, CommunityService $service): RedirectResponse
    {
        Gate::authorize('archive', $community);

        try {
            $service->archive($request->user(), $community);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['status' => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Community archived. Historical records remain preserved.']);

        return to_route('communities.show', $community);
    }

    public function restore(Request $request, Community $community, CommunityService $service): RedirectResponse
    {
        Gate::authorize('archive', $community);

        try {
            $service->restore($request->user(), $community);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['status' => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Community restored.']);

        return to_route('communities.show', $community);
    }

    public function destroy(Request $request, Community $community, CommunityService $service): RedirectResponse
    {
        Gate::authorize('delete', $community);

        try {
            $service->delete($request->user(), $community);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['community' => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Community deleted.']);

        return $request->user()->canAccessAdminDashboard()
            ? to_route('communities.index')
            : to_route('profile.edit');
    }

    /** @return array<string, mixed> */
    private function pageCommunity(Community $community, User $user): array
    {
        $membership = $community->relationLoaded('memberships')
            ? $community->memberships->first()
            : $community->memberships()->where('user_id', $user->id)->first();

        $role = $membership?->role;
        $isOwnerOrSuperAdmin = $user->isSuperAdmin() || $role === CommunityRole::Owner;
        $canManageMembersRole = $user->isSuperAdmin() || in_array($role, [CommunityRole::Owner, CommunityRole::Admin], true);

        return [
            'id' => $community->id,
            'name' => $community->name,
            'description' => $community->description,
            'is_archived' => $community->isArchived(),
            'archived_at' => $community->archived_at?->toIso8601String(),
            'created_at' => $community->created_at?->toIso8601String(),
            'my_role' => $user->isSuperAdmin() && $role === null ? 'super_admin' : $role?->value,
            'members_count' => $community->memberships_count ?? 0,
            'events_count' => $community->events_count ?? 0,
            'running_schedules_count' => $community->running_schedules_count ?? 0,
            'recurring_schedules_count' => $community->recurring_schedules_count ?? 0,
            'can_edit' => $isOwnerOrSuperAdmin && $community->canBeEdited(),
            'can_archive' => $isOwnerOrSuperAdmin && $community->canBeArchived(),
            'can_restore' => $isOwnerOrSuperAdmin && $community->canBeRestored(),
            'can_delete' => $isOwnerOrSuperAdmin && $community->canBeDeleted(),
            'can_manage_members' => $canManageMembersRole && $community->canManageMembers(),
            'can_manage_owners' => $isOwnerOrSuperAdmin,
        ];
    }
}
