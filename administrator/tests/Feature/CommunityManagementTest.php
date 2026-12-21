<?php

namespace Tests\Feature;

use App\Enums\CommunityRole;
use App\Models\Community;
use App\Models\CommunityMembership;
use App\Models\Event;
use App\Models\User;
use App\Services\CommunityMembershipService;
use App\Services\RecurringScheduleService;
use App\Services\RunningScheduleService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use RuntimeException;
use Tests\TestCase;

class CommunityManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_and_owner_can_create_communities_while_admin_and_member_are_denied(): void
    {
        $existing = Community::factory()->create(['name' => 'Existing Club']);
        $owner = $this->member($existing, CommunityRole::Owner);
        $admin = $this->member($existing, CommunityRole::Admin);
        $member = $this->member($existing, CommunityRole::Member);
        $superAdmin = $this->superAdmin();

        $this->actingAs($owner)
            ->post(route('communities.store'), [
                'name' => 'Riverfront Runners',
                'description' => 'Morning pace group.',
                'archived_at' => '2026-01-01 00:00:00',
            ])
            ->assertRedirect(route('communities.index'));

        $createdByOwner = Community::query()->where('name', 'Riverfront Runners')->firstOrFail();
        $this->assertSame('Morning pace group.', $createdByOwner->description);
        $this->assertNull($createdByOwner->archived_at);
        $this->assertSame(CommunityRole::Owner, $owner->communityRole($createdByOwner));

        $this->actingAs($superAdmin)
            ->post(route('communities.store'), [
                'name' => 'Platform Track Club',
                'description' => 'Managed globally.',
            ])
            ->assertRedirect(route('communities.index'));

        $createdBySuperAdmin = Community::query()->where('name', 'Platform Track Club')->firstOrFail();
        $this->assertSame(CommunityRole::Owner, $superAdmin->communityRole($createdBySuperAdmin));

        $this->actingAs($admin)
            ->post(route('communities.store'), ['name' => 'Admin Attempt'])
            ->assertForbidden();

        $this->actingAs($member)
            ->post(route('communities.store'), ['name' => 'Member Attempt'])
            ->assertForbidden();

        $this->assertDatabaseMissing('communities', ['name' => 'Admin Attempt']);
        $this->assertDatabaseMissing('communities', ['name' => 'Member Attempt']);
    }

    public function test_community_listing_is_scoped_by_role_and_supports_search_and_status_filters(): void
    {
        $communityA = Community::factory()->create(['name' => 'Alpha Runners']);
        $communityB = Community::factory()->archived()->create(['name' => 'Beta Archived Runners']);
        $communityC = Community::factory()->create(['name' => 'Gamma Coastal Club']);

        $user = User::factory()->create();
        $this->member($communityA, CommunityRole::Owner, $user);
        $this->member($communityB, CommunityRole::Admin, $user);
        $this->member($communityC, CommunityRole::Member, $user);
        $superAdmin = $this->superAdmin();

        $this->get(route('communities.index'))->assertRedirect(route('login'));

        $this->actingAs($user)
            ->get(route('communities.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('communities/index')
                ->where('can_create', true)
                ->has('communities.data', 2)
                ->where('communities.data.0.id', $communityA->id)
                ->where('communities.data.1.id', $communityB->id)
            );

        $this->actingAs($user)
            ->get(route('communities.index', ['search' => 'Beta', 'status' => 'archived']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('communities.data', 1)
                ->where('communities.data.0.id', $communityB->id)
            );

        $this->actingAs($superAdmin)
            ->get(route('communities.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('can_create', true)
                ->has('communities.data', 3)
            );

        $memberOnly = $this->member($communityA, CommunityRole::Member);
        $this->actingAs($memberOnly)->get(route('communities.index'))->assertForbidden();
    }

    public function test_community_detail_and_update_enforce_owner_admin_member_and_cross_community_rules(): void
    {
        $communityA = Community::factory()->create(['name' => 'Alpha Runners']);
        $communityB = Community::factory()->create(['name' => 'Beta Runners']);
        $ownerA = $this->member($communityA, CommunityRole::Owner);
        $adminA = $this->member($communityA, CommunityRole::Admin);
        $memberA = $this->member($communityA, CommunityRole::Member);
        $ownerB = $this->member($communityB, CommunityRole::Owner);
        $superAdmin = $this->superAdmin();

        $this->actingAs($ownerA)->get(route('communities.show', $communityA))->assertOk();
        $this->actingAs($adminA)->get(route('communities.show', $communityA))->assertOk();
        $this->actingAs($superAdmin)->get(route('communities.show', $communityA))->assertOk();
        $this->actingAs($ownerB)->get(route('communities.show', $communityA))->assertForbidden();
        $this->actingAs($memberA)->get(route('communities.show', $communityA))->assertForbidden();

        // Owner updates community details; Admin and foreign Owner are denied.
        $this->actingAs($ownerA)
            ->put(route('communities.update', $communityA), [
                'name' => 'Alpha City Runners',
                'description' => 'Updated club info.',
            ])
            ->assertRedirect(route('communities.show', $communityA));

        $this->assertSame('Alpha City Runners', $communityA->refresh()->name);
        $this->assertSame('Updated club info.', $communityA->description);

        $this->actingAs($adminA)->get(route('communities.edit', $communityA))->assertForbidden();
        $this->actingAs($adminA)->put(route('communities.update', $communityA), ['name' => 'Hacked'])->assertForbidden();
        $this->actingAs($ownerB)->get(route('communities.edit', $communityA))->assertForbidden();
        $this->actingAs($ownerB)->put(route('communities.update', $communityA), ['name' => 'Hacked'])->assertForbidden();
        $this->actingAs($memberA)->put(route('communities.update', $communityA), ['name' => 'Hacked'])->assertForbidden();

        // Super Admin can update any community.
        $this->actingAs($superAdmin)
            ->put(route('communities.update', $communityB), [
                'name' => 'Beta Updated',
                'description' => 'Global update.',
            ])
            ->assertRedirect(route('communities.show', $communityB));

        $this->assertSame('Beta Updated', $communityB->refresh()->name);
    }

    public function test_community_archive_and_restore_enforce_lifecycle_restrictions_including_for_super_admin(): void
    {
        $community = Community::factory()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $admin = $this->member($community, CommunityRole::Admin);
        $superAdmin = $this->superAdmin();
        $newUser = User::factory()->create();

        // Admin cannot archive or restore.
        $this->actingAs($admin)->patch(route('communities.archive', $community))->assertForbidden();

        // Owner archives community.
        $this->actingAs($owner)
            ->patch(route('communities.archive', $community))
            ->assertRedirect(route('communities.show', $community));

        $this->assertTrue($community->refresh()->isArchived());

        // Even Super Admin cannot edit, re-archive, or mutate memberships while archived.
        $this->actingAs($superAdmin)
            ->get(route('communities.show', $community))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('community.is_archived', true)
                ->where('community.can_edit', false)
                ->where('community.can_archive', false)
                ->where('community.can_restore', true)
                ->where('community.can_manage_members', false)
            );

        $this->actingAs($superAdmin)
            ->get(route('communities.edit', $community))
            ->assertRedirect(route('communities.show', $community))
            ->assertSessionHasErrors(['status']);

        $this->actingAs($superAdmin)
            ->from(route('communities.show', $community))
            ->put(route('communities.update', $community), ['name' => 'Blocked Edit'])
            ->assertRedirect(route('communities.show', $community))
            ->assertSessionHasErrors(['status']);

        $this->actingAs($superAdmin)
            ->from(route('communities.show', $community))
            ->patch(route('communities.archive', $community))
            ->assertRedirect(route('communities.show', $community))
            ->assertSessionHasErrors(['status']);

        $this->actingAs($superAdmin)
            ->from(route('communities.show', $community))
            ->post(route('communities.members.store', $community), [
                'email' => $newUser->email,
                'role' => CommunityRole::Member->value,
            ])
            ->assertRedirect(route('communities.show', $community))
            ->assertSessionHasErrors(['status']);

        // Super Admin restores community, and restoring an already-active community yields a controlled error.
        $this->actingAs($superAdmin)
            ->patch(route('communities.restore', $community))
            ->assertRedirect(route('communities.show', $community));
        $this->assertFalse($community->refresh()->isArchived());

        $this->actingAs($superAdmin)
            ->from(route('communities.show', $community))
            ->patch(route('communities.restore', $community))
            ->assertRedirect(route('communities.show', $community))
            ->assertSessionHasErrors(['status']);
    }

    public function test_community_deletion_is_allowed_only_without_operational_history_and_preserves_schedules_and_events(): void
    {
        $superAdmin = $this->superAdmin();

        // Empty community can be deleted safely by its Owner.
        $emptyCommunity = Community::factory()->create(['name' => 'Empty Club']);
        $owner = $this->member($emptyCommunity, CommunityRole::Owner);
        $this->member($emptyCommunity, CommunityRole::Member);

        $this->actingAs($owner)
            ->delete(route('communities.destroy', $emptyCommunity))
            ->assertRedirect(route('profile.edit'));

        $this->assertDatabaseMissing('communities', ['id' => $emptyCommunity->id]);
        $this->assertDatabaseMissing('community_memberships', ['community_id' => $emptyCommunity->id]);

        // Community with an event cannot be deleted even by Super Admin.
        $eventCommunity = Community::factory()->create(['name' => 'Event Club']);
        $eventOwner = $this->member($eventCommunity, CommunityRole::Owner);
        $eventAdmin = $this->member($eventCommunity, CommunityRole::Admin);
        Event::query()->create([
            'community_id' => $eventCommunity->id,
            'title' => 'Autumn 10K',
            'slug' => 'autumn-10k',
            'location_name' => 'City Park',
            'starts_at' => '2027-04-01 01:00:00',
            'ends_at' => '2027-04-01 04:00:00',
            'timezone' => 'Asia/Jakarta',
            'created_by' => $eventOwner->id,
        ]);

        $this->actingAs($eventAdmin)->delete(route('communities.destroy', $eventCommunity))->assertForbidden();

        $this->actingAs($superAdmin)
            ->from(route('communities.show', $eventCommunity))
            ->delete(route('communities.destroy', $eventCommunity))
            ->assertRedirect(route('communities.show', $eventCommunity))
            ->assertSessionHasErrors(['community']);

        $this->assertDatabaseHas('communities', ['id' => $eventCommunity->id]);
        $this->assertDatabaseHas('events', ['community_id' => $eventCommunity->id]);

        // Community with a running schedule or recurring schedule cannot be deleted.
        $scheduleCommunity = Community::factory()->create(['name' => 'Schedule Club']);
        $scheduleOwner = $this->member($scheduleCommunity, CommunityRole::Owner);
        app(RunningScheduleService::class)->create($scheduleCommunity, $scheduleOwner, [
            'title' => 'Tuesday Tempo',
            'description' => null,
            'schedule_date' => '2027-01-10',
            'start_time' => '06:00',
            'timezone' => 'UTC',
            'duration_minutes' => 45,
            'location' => 'Track',
            'latitude' => null,
            'longitude' => null,
            'distance_km' => 8,
            'difficulty' => 'intermediate',
        ]);

        $this->actingAs($scheduleOwner)
            ->from(route('communities.show', $scheduleCommunity))
            ->delete(route('communities.destroy', $scheduleCommunity))
            ->assertRedirect(route('communities.show', $scheduleCommunity))
            ->assertSessionHasErrors(['community']);
        $this->assertDatabaseHas('communities', ['id' => $scheduleCommunity->id]);

        $recurringCommunity = Community::factory()->create(['name' => 'Recurring Club']);
        $recurringOwner = $this->member($recurringCommunity, CommunityRole::Owner);
        app(RecurringScheduleService::class)->create($recurringCommunity, $recurringOwner, [
            'title' => 'Daily Jog',
            'description' => null,
            'start_time' => '06:00',
            'duration_minutes' => 30,
            'location' => 'Park',
            'latitude' => null,
            'longitude' => null,
            'distance_km' => 5,
            'difficulty' => 'beginner',
            'frequency' => 'daily',
            'weekdays' => null,
            'day_of_month' => null,
            'starts_on' => '2027-01-01',
            'ends_on' => '2027-01-05',
            'timezone' => 'UTC',
            'is_active' => false,
        ]);

        $this->actingAs($superAdmin)
            ->from(route('communities.show', $recurringCommunity))
            ->delete(route('communities.destroy', $recurringCommunity))
            ->assertRedirect(route('communities.show', $recurringCommunity))
            ->assertSessionHasErrors(['community']);
        $this->assertDatabaseHas('communities', ['id' => $recurringCommunity->id]);
    }

    public function test_member_addition_validates_existing_users_duplicates_and_owner_assignment_authorization(): void
    {
        $community = Community::factory()->create(['name' => 'City Runners']);
        $otherCommunity = Community::factory()->create(['name' => 'Coastal Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $admin = $this->member($community, CommunityRole::Admin);
        $foreignOwner = $this->member($otherCommunity, CommunityRole::Owner);
        $candidate = User::factory()->create(['email' => 'runner@awurawurun.test']);
        $secondCandidate = User::factory()->create(['email' => 'second@awurawurun.test']);

        // Unknown email rejected for authorized actor.
        $this->actingAs($admin)
            ->from(route('communities.show', $community))
            ->post(route('communities.members.store', $community), [
                'email' => 'missing@awurawurun.test',
                'role' => CommunityRole::Member->value,
            ])
            ->assertRedirect(route('communities.show', $community))
            ->assertSessionHasErrors(['email']);

        // Unauthorized foreign Owner gets 403 before email existence validation.
        $this->actingAs($foreignOwner)
            ->post(route('communities.members.store', $community), [
                'email' => 'missing@awurawurun.test',
                'role' => CommunityRole::Member->value,
            ])
            ->assertForbidden();

        // Admin can add a Member (case-insensitive email normalized).
        $this->actingAs($admin)
            ->post(route('communities.members.store', $community), [
                'email' => '  RUNNER@AWURAWURUN.TEST ',
                'role' => CommunityRole::Member->value,
            ])
            ->assertRedirect(route('communities.show', $community));

        $this->assertDatabaseHas('community_memberships', [
            'community_id' => $community->id,
            'user_id' => $candidate->id,
            'role' => CommunityRole::Member->value,
        ]);

        // Duplicate membership rejected cleanly.
        $this->actingAs($owner)
            ->from(route('communities.show', $community))
            ->post(route('communities.members.store', $community), [
                'email' => $candidate->email,
                'role' => CommunityRole::Admin->value,
            ])
            ->assertRedirect(route('communities.show', $community))
            ->assertSessionHasErrors(['email']);

        // Admin cannot add a user directly as Owner.
        $this->actingAs($admin)
            ->post(route('communities.members.store', $community), [
                'email' => $secondCandidate->email,
                'role' => CommunityRole::Owner->value,
            ])
            ->assertForbidden();

        // Owner CAN add a user directly as Owner.
        $this->actingAs($owner)
            ->post(route('communities.members.store', $community), [
                'email' => $secondCandidate->email,
                'role' => CommunityRole::Owner->value,
            ])
            ->assertRedirect(route('communities.show', $community));

        $this->assertDatabaseHas('community_memberships', [
            'community_id' => $community->id,
            'user_id' => $secondCandidate->id,
            'role' => CommunityRole::Owner->value,
        ]);
    }

    public function test_role_changes_member_removal_last_owner_protection_and_cross_community_isolation(): void
    {
        $communityA = Community::factory()->create(['name' => 'Alpha Runners']);
        $communityB = Community::factory()->create(['name' => 'Beta Runners']);
        $ownerA = $this->member($communityA, CommunityRole::Owner);
        $adminA = $this->member($communityA, CommunityRole::Admin);
        $memberA = $this->member($communityA, CommunityRole::Member);
        $ownerB = $this->member($communityB, CommunityRole::Owner);
        $memberB = $this->member($communityB, CommunityRole::Member);
        $superAdmin = $this->superAdmin();

        $ownerAMembership = $communityA->memberships()->where('user_id', $ownerA->id)->firstOrFail();
        $memberAMembership = $communityA->memberships()->where('user_id', $memberA->id)->firstOrFail();
        $memberBMembership = $communityB->memberships()->where('user_id', $memberB->id)->firstOrFail();

        // Last Owner cannot be demoted or removed even by Super Admin.
        $this->actingAs($superAdmin)
            ->from(route('communities.show', $communityA))
            ->patch(route('communities.members.update', [$communityA, $ownerAMembership]), [
                'role' => CommunityRole::Admin->value,
            ])
            ->assertRedirect(route('communities.show', $communityA))
            ->assertSessionHasErrors(['member']);

        $this->actingAs($superAdmin)
            ->from(route('communities.show', $communityA))
            ->delete(route('communities.members.destroy', [$communityA, $ownerAMembership]))
            ->assertRedirect(route('communities.show', $communityA))
            ->assertSessionHasErrors(['member']);

        $this->assertSame(CommunityRole::Owner, $ownerAMembership->refresh()->role);

        // Admin cannot promote a member to Owner or mutate Owner memberships.
        $this->actingAs($adminA)
            ->patch(route('communities.members.update', [$communityA, $memberAMembership]), [
                'role' => CommunityRole::Owner->value,
            ])
            ->assertForbidden();

        $this->actingAs($adminA)
            ->delete(route('communities.members.destroy', [$communityA, $ownerAMembership]))
            ->assertForbidden();

        // Admin CAN promote Member to Admin and back to Member.
        $this->actingAs($adminA)
            ->patch(route('communities.members.update', [$communityA, $memberAMembership]), [
                'role' => CommunityRole::Admin->value,
            ])
            ->assertRedirect(route('communities.show', $communityA));
        $this->assertSame(CommunityRole::Admin, $memberAMembership->refresh()->role);

        // Cross-community membership tampering is blocked (community A URL + community B membership ID).
        $this->actingAs($ownerA)
            ->patch(route('communities.members.update', [$communityA, $memberBMembership]), [
                'role' => CommunityRole::Admin->value,
            ])
            ->assertNotFound();

        $this->actingAs($ownerA)
            ->delete(route('communities.members.destroy', [$communityA, $memberBMembership]))
            ->assertNotFound();

        $this->actingAs($ownerB)
            ->patch(route('communities.members.update', [$communityA, $memberAMembership]), [
                'role' => CommunityRole::Member->value,
            ])
            ->assertForbidden();

        $this->assertSame(CommunityRole::Member, $memberBMembership->refresh()->role);
        $this->assertDatabaseHas('community_memberships', ['id' => $memberBMembership->id]);

        // Owner promotes another member to Owner, then removes the second Owner and removes regular member.
        $this->actingAs($ownerA)
            ->patch(route('communities.members.update', [$communityA, $memberAMembership]), [
                'role' => CommunityRole::Owner->value,
            ])
            ->assertRedirect(route('communities.show', $communityA));
        $this->assertSame(CommunityRole::Owner, $memberAMembership->refresh()->role);

        $this->actingAs($ownerA)
            ->delete(route('communities.members.destroy', [$communityA, $memberAMembership]))
            ->assertRedirect(route('communities.show', $communityA));
        $this->assertDatabaseMissing('community_memberships', ['id' => $memberAMembership->id]);
    }

    public function test_community_show_searches_filters_and_paginates_members(): void
    {
        $community = Community::factory()->create(['name' => 'Marathon Club']);
        $owner = $this->member($community, CommunityRole::Owner, User::factory()->create([
            'name' => 'Alya Owner',
            'email' => 'alya@awurawurun.test',
        ]));
        $target = $this->member($community, CommunityRole::Admin, User::factory()->create([
            'name' => 'Budi Pacer',
            'email' => 'budi.pacer@awurawurun.test',
        ]));

        for ($i = 1; $i <= 16; $i++) {
            $this->member($community, CommunityRole::Member, User::factory()->create([
                'name' => "Runner {$i}",
            ]));
        }

        $this->actingAs($owner)
            ->get(route('communities.show', $community))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('communities/show')
                ->where('community.members_count', 18)
                ->has('members.data', 15)
            );

        $this->actingAs($owner)
            ->get(route('communities.show', [
                'community' => $community,
                'member_search' => 'budi.pacer',
                'member_role' => 'admin',
            ]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('members.data', 1)
                ->where('members.data.0.user.id', $target->id)
                ->where('members.data.0.role', 'admin')
            );
    }

    public function test_community_creation_rolls_back_transaction_when_membership_creation_fails(): void
    {
        $owner = User::factory()->create();

        CommunityMembership::creating(function (): void {
            throw new RuntimeException('Simulated membership insert failure.');
        });

        try {
            app(CommunityMembershipService::class)->createCommunity('Rollback Club', $owner, 'Should not persist.');
            $this->fail('Expected simulated membership failure to throw.');
        } catch (RuntimeException) {
            $this->assertDatabaseMissing('communities', ['name' => 'Rollback Club']);
            $this->assertDatabaseCount('community_memberships', 0);
        } finally {
            CommunityMembership::flushEventListeners();
        }
    }

    private function superAdmin(): User
    {
        $user = User::factory()->create();
        $user->forceFill(['is_super_admin' => true])->save();

        return $user;
    }

    private function member(Community $community, CommunityRole $role, ?User $user = null): User
    {
        $user ??= User::factory()->create();

        CommunityMembership::query()->create([
            'community_id' => $community->id,
            'user_id' => $user->id,
            'role' => $role,
        ]);

        return $user;
    }
}
