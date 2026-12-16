<?php

namespace Tests\Feature;

use App\Enums\CommunityRole;
use App\Enums\EventStatus;
use App\Models\Community;
use App\Models\CommunityMembership;
use App\Models\Event;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Tests\TestCase;

class EventFoundationTest extends TestCase
{
    use RefreshDatabase;

    public function test_event_can_be_created_for_a_community_with_draft_as_default(): void
    {
        $community = Community::query()->create(['name' => 'River Runners']);

        $event = Event::query()->create($this->eventData($community));

        $this->assertSame(EventStatus::Draft, $event->refresh()->status);
        $this->assertSame($community->id, $event->community_id);
        $this->assertInstanceOf(CarbonImmutable::class, $event->starts_at);
        $this->assertSame('-6.2088000', $event->latitude);
        $this->assertDatabaseHas('events', ['id' => $event->id, 'slug' => 'spring-run']);
    }

    public function test_event_requires_a_valid_community(): void
    {
        $this->expectException(QueryException::class);

        Event::query()->create($this->eventData(null));
    }

    public function test_event_slug_is_unique_within_a_community_but_not_globally(): void
    {
        $firstCommunity = Community::query()->create(['name' => 'River Runners']);
        $secondCommunity = Community::query()->create(['name' => 'Hill Runners']);

        Event::query()->create($this->eventData($firstCommunity));
        Event::query()->create($this->eventData($secondCommunity));

        $this->expectException(QueryException::class);
        Event::query()->create($this->eventData($firstCommunity));
    }

    public function test_community_deletion_is_restricted_and_creator_deletion_sets_null(): void
    {
        $community = Community::query()->create(['name' => 'River Runners']);
        $creator = User::factory()->create();
        $event = Event::query()->create($this->eventData($community, $creator));

        try {
            $community->delete();
            $this->fail('Expected the community foreign key to restrict deletion.');
        } catch (QueryException) {
            $this->assertDatabaseHas('communities', ['id' => $community->id]);
        }

        $creator->delete();
        $this->assertNull($event->refresh()->created_by);
    }

    public function test_event_relationships_are_available_from_event_community_and_creator(): void
    {
        $community = Community::query()->create(['name' => 'River Runners']);
        $creator = User::factory()->create();
        $event = Event::query()->create($this->eventData($community, $creator));

        $this->assertTrue($event->community->is($community));
        $this->assertTrue($event->creator->is($creator));
        $this->assertTrue($community->events->contains($event));
        $this->assertTrue($creator->createdEvents->contains($event));
    }

    public function test_super_admin_can_use_event_abilities_across_communities(): void
    {
        $superAdmin = User::factory()->create();
        $superAdmin->forceFill(['is_super_admin' => true])->save();
        $community = Community::query()->create(['name' => 'River Runners']);
        $otherCommunity = Community::query()->create(['name' => 'Hill Runners']);
        $event = Event::query()->create($this->eventData($otherCommunity));

        $this->assertTrue(Gate::forUser($superAdmin)->allows('viewAny', [Event::class, $community]));
        $this->assertTrue(Gate::forUser($superAdmin)->allows('create', [Event::class, $community]));
        $this->assertTrue(Gate::forUser($superAdmin)->allows('view', $event));
        $this->assertTrue(Gate::forUser($superAdmin)->allows('update', $event));
        $this->assertTrue(Gate::forUser($superAdmin)->allows('delete', $event));
        $this->assertTrue(Gate::forUser($superAdmin)->allows('publish', $event));
    }

    public function test_owners_and_admins_can_manage_only_events_in_their_communities(): void
    {
        $community = Community::query()->create(['name' => 'River Runners']);
        $otherCommunity = Community::query()->create(['name' => 'Hill Runners']);
        $event = Event::query()->create($this->eventData($community));
        $foreignEvent = Event::query()->create($this->eventData($otherCommunity));

        foreach ([CommunityRole::Owner, CommunityRole::Admin] as $role) {
            $user = $this->member($community, $role);

            $this->assertTrue(Gate::forUser($user)->allows('viewAny', [Event::class, $community]));
            $this->assertTrue(Gate::forUser($user)->allows('create', [Event::class, $community]));
            $this->assertTrue(Gate::forUser($user)->allows('view', $event));
            $this->assertTrue(Gate::forUser($user)->allows('update', $event));
            $this->assertTrue(Gate::forUser($user)->allows('delete', $event));
            $this->assertTrue(Gate::forUser($user)->allows('publish', $event));
            $this->assertFalse(Gate::forUser($user)->allows('view', $foreignEvent));
            $this->assertFalse(Gate::forUser($user)->allows('update', $foreignEvent));
        }
    }

    public function test_members_and_unassigned_users_cannot_manage_events(): void
    {
        $community = Community::query()->create(['name' => 'River Runners']);
        $event = Event::query()->create($this->eventData($community));
        $member = $this->member($community, CommunityRole::Member);
        $unassigned = User::factory()->create();

        foreach ([$member, $unassigned] as $user) {
            $this->assertFalse(Gate::forUser($user)->allows('viewAny', [Event::class, $community]));
            $this->assertFalse(Gate::forUser($user)->allows('create', [Event::class, $community]));
            $this->assertFalse(Gate::forUser($user)->allows('view', $event));
            $this->assertFalse(Gate::forUser($user)->allows('update', $event));
            $this->assertFalse(Gate::forUser($user)->allows('delete', $event));
            $this->assertFalse(Gate::forUser($user)->allows('publish', $event));
        }
    }

    /** @return array<string, mixed> */
    private function eventData(?Community $community, ?User $creator = null): array
    {
        return [
            'community_id' => $community?->id ?? 0,
            'title' => 'Spring Run',
            'slug' => 'spring-run',
            'location_name' => 'City Park',
            'latitude' => '-6.2088',
            'longitude' => '106.8456',
            'starts_at' => '2027-03-20 01:00:00',
            'ends_at' => '2027-03-20 04:00:00',
            'timezone' => 'Asia/Jakarta',
            'created_by' => $creator?->id,
        ];
    }

    private function member(Community $community, CommunityRole $role): User
    {
        $user = User::factory()->create();

        CommunityMembership::query()->create([
            'community_id' => $community->id,
            'user_id' => $user->id,
            'role' => $role,
        ]);

        return $user;
    }
}
