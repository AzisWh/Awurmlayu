<?php

namespace Tests\Feature\Authorization;

use App\Enums\CommunityRole;
use App\Models\Community;
use App\Models\CommunityMembership;
use App\Models\User;
use App\Services\CommunityMembershipService;
use DomainException;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Tests\TestCase;

class RoleAuthorizationTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_can_access_dashboard_without_community_membership(): void
    {
        $user = User::factory()->create();
        $user->forceFill(['is_super_admin' => true])->save();
        $community = Community::query()->create(['name' => 'Platform Community']);

        $this->actingAs($user)->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('auth.user.global_role', 'super_admin')
            );

        $this->assertTrue(Gate::forUser($user)->allows('view', $community));
        $this->assertTrue(Gate::forUser($user)->allows('manageMembers', $community));
    }

    public function test_unassigned_user_is_forbidden_from_dashboard(): void
    {
        $this->actingAs(User::factory()->create())
            ->get(route('dashboard'))
            ->assertForbidden();
    }

    public function test_owner_and_admin_can_access_admin_dashboard(): void
    {
        $community = Community::query()->create(['name' => 'River Runners']);

        foreach ([CommunityRole::Owner, CommunityRole::Admin] as $role) {
            $user = $this->member($community, $role);

            $this->actingAs($user)->get(route('dashboard'))->assertOk();
        }
    }

    public function test_community_member_is_forbidden_from_admin_dashboard(): void
    {
        $user = User::factory()->create();
        $community = Community::query()->create(['name' => 'River Runners']);
        CommunityMembership::query()->create([
            'user_id' => $user->id,
            'community_id' => $community->id,
            'role' => CommunityRole::Member,
        ]);

        $this->actingAs($user)->get(route('dashboard'))->assertForbidden();
    }

    public function test_member_role_is_not_shared_to_admin_web_settings(): void
    {
        $user = User::factory()->create();
        $community = Community::query()->create(['name' => 'River Runners']);
        $this->member($community, CommunityRole::Member, $user);

        $this->actingAs($user)->get(route('profile.edit'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('auth.user.community_memberships', [])
            );
    }

    public function test_owner_and_admin_can_manage_community_members_but_member_cannot(): void
    {
        $community = Community::query()->create(['name' => 'River Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $admin = $this->member($community, CommunityRole::Admin);
        $member = $this->member($community, CommunityRole::Member);

        $this->assertTrue(Gate::forUser($owner)->allows('manageMembers', $community));
        $this->assertTrue(Gate::forUser($admin)->allows('manageMembers', $community));
        $this->assertFalse(Gate::forUser($member)->allows('manageMembers', $community));
        $this->assertTrue(Gate::forUser($owner)->allows('delete', $community));
        $this->assertFalse(Gate::forUser($admin)->allows('delete', $community));
    }

    public function test_members_can_view_only_communities_they_belong_to(): void
    {
        $communityA = Community::query()->create(['name' => 'River Runners']);
        $communityB = Community::query()->create(['name' => 'Hill Runners']);
        $member = $this->member($communityA, CommunityRole::Member);

        $this->assertFalse(Gate::forUser($member)->allows('view', $communityA));
        $this->assertFalse(Gate::forUser($member)->allows('view', $communityB));
        $this->assertTrue(Gate::forUser($member)->allows('viewMobile', $communityA));
        $this->assertFalse(Gate::forUser($member)->allows('viewMobile', $communityB));
        $this->assertFalse(Gate::forUser($member)->allows('manageMembers', $communityB));
    }

    public function test_member_cannot_change_another_members_role(): void
    {
        $community = Community::query()->create(['name' => 'River Runners']);
        $member = $this->member($community, CommunityRole::Member);
        $target = $this->member($community, CommunityRole::Member);
        $membership = $target->communityMemberships()->firstOrFail();

        $this->expectException(AuthorizationException::class);
        app(CommunityMembershipService::class)->changeRole($member, $membership, CommunityRole::Admin);
    }

    public function test_user_can_hold_different_roles_in_multiple_communities(): void
    {
        $user = User::factory()->create();
        $communityA = Community::query()->create(['name' => 'River Runners']);
        $communityB = Community::query()->create(['name' => 'Hill Runners']);
        $this->member($communityA, CommunityRole::Owner, $user);
        $this->member($communityB, CommunityRole::Member, $user);

        $this->actingAs($user)->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('auth.user.community_memberships.0.role', 'owner')
                ->has('auth.user.community_memberships', 1)
            );

        $this->withToken($user->createToken('mobile test')->plainTextToken)
            ->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonCount(2, 'data.user.community_memberships')
            ->assertJsonPath('data.user.community_memberships.0.role', 'owner')
            ->assertJsonPath('data.user.community_memberships.1.role', 'member');
    }

    public function test_api_profile_includes_global_and_community_roles(): void
    {
        $user = User::factory()->create();
        $community = Community::query()->create(['name' => 'River Runners']);
        $this->member($community, CommunityRole::Member, $user);
        $token = $user->createToken('test device')->plainTextToken;

        $this->withToken($token)->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('data.user.global_role', null)
            ->assertJsonPath('data.user.community_memberships.0.community.name', 'River Runners')
            ->assertJsonPath('data.user.community_memberships.0.role', 'member');
    }

    public function test_last_owner_cannot_be_demoted_or_removed(): void
    {
        $community = Community::query()->create(['name' => 'River Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $membership = $owner->communityMemberships()->firstOrFail();
        $service = app(CommunityMembershipService::class);

        try {
            $service->changeRole($owner, $membership, CommunityRole::Admin);
            $this->fail('Expected last owner protection when demoting the only owner.');
        } catch (DomainException) {
            $this->assertSame(CommunityRole::Owner, $membership->refresh()->role);
        }

        try {
            $service->remove($owner, $membership);
            $this->fail('Expected last owner protection when removing the only owner.');
        } catch (DomainException) {
            $this->assertDatabaseHas('community_memberships', [
                'id' => $membership->id,
                'role' => CommunityRole::Owner->value,
            ]);
        }
    }

    public function test_owner_can_be_changed_when_another_owner_remains(): void
    {
        $community = Community::query()->create(['name' => 'River Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $this->member($community, CommunityRole::Owner);
        $membership = $owner->communityMemberships()->firstOrFail();

        app(CommunityMembershipService::class)->changeRole($owner, $membership, CommunityRole::Admin);

        $this->assertSame(CommunityRole::Admin, $membership->refresh()->role);
    }

    public function test_admin_cannot_change_an_owner_membership(): void
    {
        $community = Community::query()->create(['name' => 'River Runners']);
        $admin = $this->member($community, CommunityRole::Admin);
        $owner = $this->member($community, CommunityRole::Owner);
        $membership = $owner->communityMemberships()->firstOrFail();

        $this->expectException(AuthorizationException::class);
        app(CommunityMembershipService::class)->changeRole($admin, $membership, CommunityRole::Admin);
    }

    public function test_admin_cannot_promote_a_member_to_owner(): void
    {
        $community = Community::query()->create(['name' => 'River Runners']);
        $admin = $this->member($community, CommunityRole::Admin);
        $member = $this->member($community, CommunityRole::Member);
        $membership = $member->communityMemberships()->firstOrFail();

        $this->expectException(AuthorizationException::class);
        app(CommunityMembershipService::class)->changeRole($admin, $membership, CommunityRole::Owner);
    }

    public function test_community_creation_assigns_the_creator_as_owner(): void
    {
        $owner = User::factory()->create();

        $community = app(CommunityMembershipService::class)->createCommunity('River Runners', $owner);

        $this->assertSame(CommunityRole::Owner, $owner->communityMemberships()->firstOrFail()->role);
        $this->assertSame('River Runners', $community->name);
    }

    public function test_super_admin_retains_community_authority_without_global_gate_bypass(): void
    {
        $superAdmin = User::factory()->create();
        $superAdmin->forceFill(['is_super_admin' => true])->save();
        $community = Community::query()->create(['name' => 'River Runners']);

        Gate::define('non-community-restricted-ability', fn (User $user): bool => false);

        $this->assertTrue(Gate::forUser($superAdmin)->allows('access-dashboard'));
        $this->assertTrue(Gate::forUser($superAdmin)->allows('view', $community));
        $this->assertTrue(Gate::forUser($superAdmin)->allows('viewMobile', $community));
        $this->assertTrue(Gate::forUser($superAdmin)->allows('manageMembers', $community));
        $this->assertTrue(Gate::forUser($superAdmin)->allows('manageOwners', $community));
        $this->assertTrue(Gate::forUser($superAdmin)->allows('update', $community));
        $this->assertTrue(Gate::forUser($superAdmin)->allows('delete', $community));
        $this->assertFalse(Gate::forUser($superAdmin)->allows('non-community-restricted-ability'));
    }

    private function member(Community $community, CommunityRole $role, ?User $user = null): User
    {
        $user ??= User::factory()->create();

        CommunityMembership::query()->create([
            'user_id' => $user->id,
            'community_id' => $community->id,
            'role' => $role,
        ]);

        return $user;
    }
}
