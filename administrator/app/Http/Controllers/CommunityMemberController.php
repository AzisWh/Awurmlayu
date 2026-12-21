<?php

namespace App\Http\Controllers;

use App\Enums\CommunityRole;
use App\Http\Requests\StoreCommunityMemberRequest;
use App\Http\Requests\UpdateCommunityMemberRequest;
use App\Models\Community;
use App\Models\CommunityMembership;
use App\Models\User;
use App\Services\CommunityMembershipService;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class CommunityMemberController extends Controller
{
    public function store(
        StoreCommunityMemberRequest $request,
        Community $community,
        CommunityMembershipService $service,
    ): RedirectResponse {
        Gate::authorize('manageMembers', $community);

        $data = $request->validated();
        $role = CommunityRole::from($data['role']);

        if ($role === CommunityRole::Owner) {
            Gate::authorize('manageOwners', $community);
        }

        $targetUser = User::query()->where('email', $data['email'])->firstOrFail();

        try {
            $service->addMember($request->user(), $community, $targetUser, $role);
        } catch (DomainException $exception) {
            $field = $community->refresh()->canManageMembers() ? 'email' : 'status';

            throw ValidationException::withMessages([$field => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => "{$targetUser->name} added to the community."]);

        return to_route('communities.show', $community);
    }

    public function update(
        UpdateCommunityMemberRequest $request,
        Community $community,
        CommunityMembership $membership,
        CommunityMembershipService $service,
    ): RedirectResponse {
        Gate::authorize('manageMembers', $community);
        abort_unless($membership->community_id === $community->id, 404);

        $role = CommunityRole::from($request->validated('role'));

        if ($membership->role === CommunityRole::Owner || $role === CommunityRole::Owner) {
            Gate::authorize('manageOwners', $community);
        }

        try {
            $service->changeRole($request->user(), $membership, $role);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['member' => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Member role updated.']);

        if (! $request->user()->canAccessAdminDashboard()) {
            return to_route('profile.edit');
        }

        return Gate::allows('view', $community)
            ? to_route('communities.show', $community)
            : to_route('communities.index');
    }

    public function destroy(
        Request $request,
        Community $community,
        CommunityMembership $membership,
        CommunityMembershipService $service,
    ): RedirectResponse {
        Gate::authorize('manageMembers', $community);
        abort_unless($membership->community_id === $community->id, 404);

        if ($membership->role === CommunityRole::Owner) {
            Gate::authorize('manageOwners', $community);
        }

        try {
            $service->remove($request->user(), $membership);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['member' => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Member removed from the community.']);

        if (! $request->user()->canAccessAdminDashboard()) {
            return to_route('profile.edit');
        }

        return Gate::allows('view', $community)
            ? to_route('communities.show', $community)
            : to_route('communities.index');
    }
}
