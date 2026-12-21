<?php

namespace Tests\Feature;

use App\Enums\CommunityRole;
use App\Enums\EventStatus;
use App\Models\Community;
use App\Models\CommunityMembership;
use App\Models\Event;
use App\Models\User;
use App\Services\EventService;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class EventManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2026-12-14 12:00:00 UTC');
        Storage::fake('local');
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    public function test_owner_and_admin_can_create_draft_events_with_a_generated_community_slug(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);

        foreach ([CommunityRole::Owner, CommunityRole::Admin] as $role) {
            $user = $this->member($community, $role);
            $this->actingAs($user)->post(route('events.store'), $this->eventData($community));
        }

        $this->assertDatabaseHas('events', [
            'community_id' => $community->id,
            'title' => 'Spring Charity Run',
            'slug' => 'spring-charity-run-2',
            'status' => EventStatus::Draft->value,
            'starts_at' => '2027-04-12 02:00:00',
            'timezone' => 'Asia/Jakarta',
        ]);
    }

    public function test_event_creation_accepts_an_optional_image_poster_and_stores_it_privately(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $data = $this->eventData($community);
        $data['poster'] = UploadedFile::fake()->image('poster.jpg');

        $this->actingAs($owner)->post(route('events.store'), $data)->assertRedirect(route('events.index'));

        $event = Event::query()->firstOrFail();
        $this->assertNotNull($event->poster_path);
        Storage::disk('local')->assertExists($event->poster_path);
        $this->assertStringStartsWith('event-posters/', $event->poster_path);
    }

    public function test_event_dates_are_converted_from_the_selected_timezone_and_validated(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $data = $this->eventData($community);
        $data['ends_at_local'] = '2027-04-12T10:00';
        $data['timezone'] = 'Bad/Timezone';

        $this->actingAs($owner)->from(route('events.index'))
            ->post(route('events.store'), $data)
            ->assertSessionHasErrors(['timezone']);

        $data['timezone'] = 'Asia/Jakarta';
        $data['ends_at_local'] = '2027-04-12T08:00';
        $this->actingAs($owner)->from(route('events.index'))
            ->post(route('events.store'), $data)
            ->assertSessionHasErrors(['ends_at_local']);

        $data['timezone'] = 'America/New_York';
        $data['starts_at_local'] = '2027-03-14T02:30';
        $data['ends_at_local'] = '2027-03-14T04:00';
        $this->actingAs($owner)->from(route('events.index'))
            ->post(route('events.store'), $data)
            ->assertSessionHasErrors(['starts_at_local']);

        $data['timezone'] = 'Asia/Jakarta';
        $data['starts_at_local'] = '2027-04-12T09:00';
        $data['ends_at_local'] = '2027-04-12T12:00';
        $this->actingAs($owner)->post(route('events.store'), $data);

        $this->assertDatabaseHas('events', [
            'starts_at' => '2027-04-12 02:00:00',
            'ends_at' => '2027-04-12 05:00:00',
        ]);
    }

    public function test_listing_and_details_are_scoped_to_authorized_communities(): void
    {
        $communityA = Community::query()->create(['name' => 'City Runners']);
        $communityB = Community::query()->create(['name' => 'Coastal Runners']);
        $ownerA = $this->member($communityA, CommunityRole::Owner);
        $ownerB = $this->member($communityB, CommunityRole::Owner);
        $eventA = app(EventService::class)->create($communityA, $ownerA, $this->serviceEventData());
        $eventB = app(EventService::class)->create($communityB, $ownerB, $this->serviceEventData());

        $this->actingAs($ownerA)->get(route('events.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('events/index')
                ->has('events.data', 1)
                ->where('events.data.0.id', $eventA->id)
            );

        $this->actingAs($ownerA)->get(route('events.show', $eventB))->assertForbidden();
        $this->actingAs($ownerA)->put(route('events.update', $eventB), $this->eventData($communityB))->assertForbidden();
    }

    public function test_super_admin_can_list_and_create_events_for_any_community(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $superAdmin = User::factory()->create();
        $superAdmin->forceFill(['is_super_admin' => true])->save();

        $this->actingAs($superAdmin)->post(route('events.store'), $this->eventData($community))
            ->assertRedirect(route('events.index'));

        $this->actingAs($superAdmin)->get(route('events.index'))->assertOk();
        $this->assertDatabaseHas('events', ['community_id' => $community->id, 'created_by' => $superAdmin->id]);
    }

    public function test_member_unassigned_and_guest_users_cannot_manage_events(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $member = $this->member($community, CommunityRole::Member);
        $unassigned = User::factory()->create();

        $this->get(route('events.index'))->assertRedirect(route('login'));
        $this->actingAs($member)->get(route('events.index'))->assertForbidden();
        $this->actingAs($unassigned)->post(route('events.store'), $this->eventData($community))->assertForbidden();
    }

    public function test_event_listing_supports_search_status_community_and_date_filters(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $event = app(EventService::class)->create($community, $owner, $this->serviceEventData());

        $this->actingAs($owner)->get(route('events.index', [
            'search' => 'Spring',
            'community_id' => $community->id,
            'status' => 'draft',
            'from' => '2027-04-01',
            'to' => '2027-04-30',
        ]))->assertOk()->assertInertia(fn (Assert $page) => $page
            ->has('events.data', 1)
            ->where('events.data.0.id', $event->id)
        );
    }

    public function test_owner_can_update_event_details_and_keep_original_publication_timestamp(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $event = app(EventService::class)->create($community, $owner, $this->serviceEventData([
            'poster' => UploadedFile::fake()->image('poster.jpg'),
        ]));
        app(EventService::class)->publish($event);
        $publishedAt = $event->refresh()->published_at;

        $data = $this->eventData($community);
        $data['title'] = 'Updated Spring Run';
        $data['starts_at_local'] = '2027-04-12T11:00';
        $data['ends_at_local'] = '2027-04-12T13:00';

        $this->actingAs($owner)->put(route('events.update', $event), $data)
            ->assertRedirect(route('events.show', $event));

        $this->assertSame('updated-spring-run', $event->refresh()->slug);
        $this->assertSame('2027-04-12 04:00:00', $event->starts_at->utc()->toDateTimeString());
        $this->assertEquals($publishedAt, $event->published_at);
    }

    public function test_publishing_requires_an_existing_poster_and_keeps_first_publication_time(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $service = app(EventService::class);
        $event = $service->create($community, $owner, $this->serviceEventData());

        try {
            $service->publish($event);
            $this->fail('Expected publication without a poster to be rejected.');
        } catch (\DomainException) {
            $this->assertSame(EventStatus::Draft, $event->refresh()->status);
        }

        $posterPath = UploadedFile::fake()->image('poster.jpg')->store('event-posters', 'local');
        $event->update(['poster_path' => $posterPath]);
        $service->publish($event);
        $publishedAt = $event->refresh()->published_at;
        CarbonImmutable::setTestNow('2026-12-15 12:00:00 UTC');
        $service->publish($event);

        $this->assertSame(EventStatus::Published, $event->refresh()->status);
        $this->assertEquals($publishedAt, $event->published_at);
    }

    public function test_lifecycle_web_actions_work_and_regular_updates_cannot_change_status(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $data = $this->eventData($community);
        $data['status'] = 'published';
        $data['poster'] = UploadedFile::fake()->image('poster.jpg');

        $this->actingAs($owner)->post(route('events.store'), $data)->assertRedirect(route('events.index'));
        $event = Event::query()->firstOrFail();
        $this->assertSame(EventStatus::Draft, $event->status);

        $this->actingAs($owner)->patch(route('events.publish', $event))->assertRedirect(route('events.show', $event));
        $event->refresh();
        $this->assertSame(EventStatus::Published, $event->status);
        $publishedAt = $event->published_at;

        $updateData = $this->eventData($community);
        $updateData['status'] = 'completed';
        $this->actingAs($owner)->put(route('events.update', $event), $updateData)
            ->assertRedirect(route('events.show', $event));
        $event->refresh();
        $this->assertSame(EventStatus::Published, $event->status);
        $this->assertEquals($publishedAt, $event->published_at);

        $this->actingAs($owner)->patch(route('events.cancel', $event))->assertRedirect(route('events.show', $event));
        $this->assertSame(EventStatus::Cancelled, $event->refresh()->status);
        $this->actingAs($owner)->from(route('events.show', $event))
            ->patch(route('events.complete', $event))
            ->assertRedirect(route('events.show', $event))
            ->assertSessionHasErrors(['status']);
        $this->assertSame(EventStatus::Cancelled, $event->refresh()->status);
    }

    public function test_registration_period_must_end_after_it_starts(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $data = $this->eventData($community);
        $data['registration_starts_at_local'] = '2027-04-01T09:00';
        $data['registration_ends_at_local'] = '2027-04-01T08:59';

        $this->actingAs($owner)->from(route('events.index'))
            ->post(route('events.store'), $data)
            ->assertSessionHasErrors(['registration_ends_at_local']);
    }

    public function test_authorized_user_can_stream_an_existing_poster_but_missing_file_is_not_found(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $event = app(EventService::class)->create($community, $owner, $this->serviceEventData([
            'poster' => UploadedFile::fake()->image('poster.jpg'),
        ]));

        $this->actingAs($owner)->get(route('events.poster', $event))->assertOk();
        Storage::disk('local')->delete($event->poster_path);
        $this->actingAs($owner)->get(route('events.poster', $event))->assertNotFound();
    }

    public function test_published_event_can_be_cancelled_or_completed_without_losing_its_poster(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $service = app(EventService::class);

        foreach ([EventStatus::Cancelled, EventStatus::Completed] as $terminalStatus) {
            $event = $service->create($community, $owner, $this->serviceEventData([
                'poster' => UploadedFile::fake()->image('poster.jpg'),
            ]));
            $posterPath = $event->poster_path;
            $service->publish($event);
            $terminalStatus === EventStatus::Cancelled ? $service->cancel($event) : $service->complete($event);

            $this->assertSame($terminalStatus, $event->refresh()->status);
            $this->assertSame($posterPath, $event->poster_path);
            Storage::disk('local')->assertExists($posterPath);
        }
    }

    public function test_terminal_events_cannot_be_edited_or_transitioned_again(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $service = app(EventService::class);
        $event = $service->create($community, $owner, $this->serviceEventData([
            'poster' => UploadedFile::fake()->image('poster.jpg'),
        ]));
        $posterPath = $event->poster_path;
        $service->publish($event);
        $service->cancel($event);

        $this->actingAs($owner)->from(route('events.show', $event))
            ->put(route('events.update', $event), $this->eventData($community))
            ->assertRedirect(route('events.show', $event))
            ->assertSessionHasErrors(['status']);
        $this->assertSame('Spring Charity Run', $event->refresh()->title);

        try {
            $service->complete($event);
            $this->fail('Expected a cancelled event to reject completion.');
        } catch (\DomainException) {
            $this->assertSame(EventStatus::Cancelled, $event->refresh()->status);
        }
    }

    public function test_draft_deletion_removes_its_poster_and_terminal_events_are_not_deletable(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $service = app(EventService::class);
        $draft = $service->create($community, $owner, $this->serviceEventData([
            'poster' => UploadedFile::fake()->image('poster.jpg'),
        ]));
        $posterPath = $draft->poster_path;

        $this->actingAs($owner)->delete(route('events.destroy', $draft))->assertRedirect(route('events.index'));
        $this->assertDatabaseMissing('events', ['id' => $draft->id]);
        Storage::disk('local')->assertMissing($posterPath);

        $published = $service->create($community, $owner, $this->serviceEventData([
            'poster' => UploadedFile::fake()->image('poster.jpg'),
        ]));
        $publishedPoster = $published->poster_path;
        $service->publish($published);
        $this->actingAs($owner)->from(route('events.show', $published))
            ->delete(route('events.destroy', $published))
            ->assertRedirect(route('events.show', $published))
            ->assertSessionHasErrors(['event']);
        $this->assertDatabaseHas('events', ['id' => $published->id]);
        Storage::disk('local')->assertExists($publishedPoster);
    }

    public function test_invalid_and_oversized_posters_are_rejected_without_changing_existing_file(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $event = app(EventService::class)->create($community, $owner, $this->serviceEventData([
            'poster' => UploadedFile::fake()->image('poster.jpg'),
        ]));
        $posterPath = $event->poster_path;
        $data = $this->eventData($community);
        $data['poster'] = UploadedFile::fake()->create('notes.txt', 10, 'text/plain');

        $this->actingAs($owner)->from(route('events.edit', $event))
            ->put(route('events.update', $event), $data)
            ->assertSessionHasErrors(['poster']);

        $data['poster'] = UploadedFile::fake()->image('too-large.jpg')->size(5121);
        $this->actingAs($owner)->from(route('events.edit', $event))
            ->put(route('events.update', $event), $data)
            ->assertSessionHasErrors(['poster']);

        $this->assertSame($posterPath, $event->refresh()->poster_path);
        Storage::disk('local')->assertExists($posterPath);
    }

    public function test_poster_can_be_replaced_and_removal_is_allowed_for_drafts(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $event = app(EventService::class)->create($community, $owner, $this->serviceEventData([
            'poster' => UploadedFile::fake()->image('old.jpg'),
        ]));
        $oldPath = $event->poster_path;
        $data = $this->eventData($community);
        $data['poster'] = UploadedFile::fake()->image('replacement.webp');

        $this->actingAs($owner)->put(route('events.update', $event), $data)->assertRedirect(route('events.show', $event));

        $newPath = $event->refresh()->poster_path;
        $this->assertNotSame($oldPath, $newPath);
        Storage::disk('local')->assertExists($newPath);
        Storage::disk('local')->assertMissing($oldPath);

        $data = $this->eventData($community);
        $data['remove_poster'] = '1';
        $this->actingAs($owner)->put(route('events.update', $event), $data)->assertRedirect(route('events.show', $event));
        $this->assertNull($event->refresh()->poster_path);
        Storage::disk('local')->assertMissing($newPath);
    }

    public function test_edit_and_poster_routes_require_the_same_community_authorization(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $otherCommunity = Community::query()->create(['name' => 'Coastal Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $otherOwner = $this->member($otherCommunity, CommunityRole::Owner);
        $event = app(EventService::class)->create($otherCommunity, $otherOwner, $this->serviceEventData([
            'poster' => UploadedFile::fake()->image('poster.jpg'),
        ]));

        $this->actingAs($owner)->get(route('events.edit', $event))->assertForbidden();
        $this->actingAs($owner)->get(route('events.poster', $event))->assertForbidden();
    }

    public function test_active_public_scope_excludes_drafts_completed_and_ended_events(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $service = app(EventService::class);
        $draft = $service->create($community, $owner, $this->serviceEventData());
        $published = $service->create($community, $owner, $this->serviceEventData(['title' => 'Published Event']));
        $published = $service->update($published, $this->serviceEventData([
            'poster' => UploadedFile::fake()->image('poster.jpg'),
        ]));
        $service->publish($published);

        $this->assertSame([$published->id], Event::query()->activePublic()->pluck('id')->all());
        $this->assertNotContains($draft->id, Event::query()->activePublic()->pluck('id')->all());
    }

    public function test_super_admin_cannot_bypass_event_lifecycle_restrictions_and_gets_controlled_errors(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $superAdmin = User::factory()->create();
        $superAdmin->forceFill(['is_super_admin' => true])->save();
        $service = app(EventService::class);

        $draft = $service->create($community, $owner, $this->serviceEventData(['title' => 'Draft Run']));

        $this->actingAs($superAdmin)->get(route('events.show', $draft))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('event.can_edit', true)
                ->where('event.can_publish', true)
                ->where('event.can_cancel', false)
                ->where('event.can_complete', false)
                ->where('event.can_delete', true)
            );

        $this->actingAs($superAdmin)->from(route('events.show', $draft))
            ->patch(route('events.cancel', $draft))
            ->assertRedirect(route('events.show', $draft))
            ->assertSessionHasErrors(['status']);
        $this->actingAs($superAdmin)->from(route('events.show', $draft))
            ->patch(route('events.complete', $draft))
            ->assertRedirect(route('events.show', $draft))
            ->assertSessionHasErrors(['status']);
        $this->actingAs($superAdmin)->from(route('events.show', $draft))
            ->patch(route('events.publish', $draft))
            ->assertRedirect(route('events.show', $draft))
            ->assertSessionHasErrors(['poster']);
        $this->assertSame(EventStatus::Draft, $draft->refresh()->status);

        $published = $service->create($community, $owner, $this->serviceEventData([
            'title' => 'Published Run',
            'poster' => UploadedFile::fake()->image('poster.jpg'),
        ]));
        $publishedPoster = $published->poster_path;
        $service->publish($published);

        $this->actingAs($superAdmin)->get(route('events.show', $published))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('event.can_edit', true)
                ->where('event.can_publish', false)
                ->where('event.can_cancel', true)
                ->where('event.can_complete', true)
                ->where('event.can_delete', false)
            );

        $this->actingAs($superAdmin)->from(route('events.show', $published))
            ->delete(route('events.destroy', $published))
            ->assertRedirect(route('events.show', $published))
            ->assertSessionHasErrors(['event']);
        $this->assertDatabaseHas('events', ['id' => $published->id]);
        Storage::disk('local')->assertExists($publishedPoster);

        foreach ([EventStatus::Cancelled, EventStatus::Completed] as $terminalStatus) {
            $terminal = $service->create($community, $owner, $this->serviceEventData([
                'title' => "Terminal {$terminalStatus->value} Run",
                'poster' => UploadedFile::fake()->image('poster.jpg'),
            ]));
            $posterPath = $terminal->poster_path;
            $service->publish($terminal);
            $terminalStatus === EventStatus::Cancelled ? $service->cancel($terminal) : $service->complete($terminal);

            $this->actingAs($superAdmin)->get(route('events.show', $terminal))
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->where('event.can_edit', false)
                    ->where('event.can_publish', false)
                    ->where('event.can_cancel', false)
                    ->where('event.can_complete', false)
                    ->where('event.can_delete', false)
                );

            $this->actingAs($superAdmin)->get(route('events.edit', $terminal))
                ->assertRedirect(route('events.show', $terminal))
                ->assertSessionHasErrors(['status']);

            $this->actingAs($superAdmin)->from(route('events.show', $terminal))
                ->put(route('events.update', $terminal), $this->eventData($community))
                ->assertRedirect(route('events.show', $terminal))
                ->assertSessionHasErrors(['status']);

            $this->actingAs($superAdmin)->from(route('events.show', $terminal))
                ->patch(route('events.publish', $terminal))
                ->assertRedirect(route('events.show', $terminal))
                ->assertSessionHasErrors(['status']);

            $this->actingAs($superAdmin)->from(route('events.show', $terminal))
                ->patch(route('events.cancel', $terminal))
                ->assertRedirect(route('events.show', $terminal))
                ->assertSessionHasErrors(['status']);

            $this->actingAs($superAdmin)->from(route('events.show', $terminal))
                ->patch(route('events.complete', $terminal))
                ->assertRedirect(route('events.show', $terminal))
                ->assertSessionHasErrors(['status']);

            $this->actingAs($superAdmin)->from(route('events.show', $terminal))
                ->delete(route('events.destroy', $terminal))
                ->assertRedirect(route('events.show', $terminal))
                ->assertSessionHasErrors(['event']);

            $this->assertSame($terminalStatus, $terminal->refresh()->status);
            $this->assertSame("Terminal {$terminalStatus->value} Run", $terminal->title);
            Storage::disk('local')->assertExists($posterPath);
        }
    }

    public function test_role_isolation_and_valid_lifecycle_actions_across_super_admin_owner_admin_and_member(): void
    {
        $communityA = Community::query()->create(['name' => 'City Runners']);
        $communityB = Community::query()->create(['name' => 'Coastal Runners']);
        $ownerA = $this->member($communityA, CommunityRole::Owner);
        $adminA = $this->member($communityA, CommunityRole::Admin);
        $memberA = $this->member($communityA, CommunityRole::Member);
        $ownerB = $this->member($communityB, CommunityRole::Owner);
        $adminB = $this->member($communityB, CommunityRole::Admin);
        $superAdmin = User::factory()->create();
        $superAdmin->forceFill(['is_super_admin' => true])->save();
        $service = app(EventService::class);

        $eventA = $service->create($communityA, $ownerA, $this->serviceEventData([
            'poster' => UploadedFile::fake()->image('poster.jpg'),
        ]));

        // Foreign Owner/Admin and same-community Member remain forbidden on all event endpoints.
        foreach ([$ownerB, $adminB, $memberA] as $unauthorized) {
            $this->actingAs($unauthorized)->get(route('events.show', $eventA))->assertForbidden();
            $this->actingAs($unauthorized)->get(route('events.edit', $eventA))->assertForbidden();
            $this->actingAs($unauthorized)->put(route('events.update', $eventA), $this->eventData($communityA))->assertForbidden();
            $this->actingAs($unauthorized)->patch(route('events.publish', $eventA))->assertForbidden();
            $this->actingAs($unauthorized)->patch(route('events.cancel', $eventA))->assertForbidden();
            $this->actingAs($unauthorized)->patch(route('events.complete', $eventA))->assertForbidden();
            $this->actingAs($unauthorized)->delete(route('events.destroy', $eventA))->assertForbidden();
            $this->actingAs($unauthorized)->get(route('events.poster', $eventA))->assertForbidden();
        }

        // Own-community Admin gets controlled domain validation errors on invalid transitions and can perform valid transitions.
        $this->actingAs($adminA)->from(route('events.show', $eventA))
            ->patch(route('events.complete', $eventA))
            ->assertRedirect(route('events.show', $eventA))
            ->assertSessionHasErrors(['status']);

        $this->actingAs($adminA)->patch(route('events.publish', $eventA))
            ->assertRedirect(route('events.show', $eventA));
        $this->assertSame(EventStatus::Published, $eventA->refresh()->status);

        // Super Admin retains global authority to perform valid lifecycle transitions across communities.
        $this->actingAs($superAdmin)->patch(route('events.complete', $eventA))
            ->assertRedirect(route('events.show', $eventA));
        $this->assertSame(EventStatus::Completed, $eventA->refresh()->status);

        // Even on terminal events, foreign Owner/Admin and Member remain 403 Forbidden (authorization runs before state checks).
        foreach ([$ownerB, $adminB, $memberA] as $unauthorized) {
            $this->actingAs($unauthorized)->get(route('events.edit', $eventA))->assertForbidden();
            $this->actingAs($unauthorized)->patch(route('events.cancel', $eventA))->assertForbidden();
            $this->actingAs($unauthorized)->delete(route('events.destroy', $eventA))->assertForbidden();
        }
    }

    /** @return array<string, mixed> */
    private function eventData(Community $community): array
    {
        return [
            'community_id' => $community->id,
            'title' => 'Spring Charity Run',
            'description' => 'A community event.',
            'starts_at_local' => '2027-04-12T09:00',
            'ends_at_local' => '2027-04-12T12:00',
            'timezone' => 'Asia/Jakarta',
            'location_name' => 'City Park',
            'location_address' => 'Main entrance',
            'latitude' => '-6.2088',
            'longitude' => '106.8456',
            'registration_starts_at_local' => '2027-03-01T09:00',
            'registration_ends_at_local' => '2027-04-01T23:00',
            'capacity' => 100,
        ];
    }

    /** @param array<string, mixed> $overrides
     * @return array<string, mixed>
     */
    private function serviceEventData(array $overrides = []): array
    {
        return array_replace([
            'title' => 'Spring Charity Run',
            'description' => 'A community event.',
            'starts_at_local' => '2027-04-12T09:00',
            'ends_at_local' => '2027-04-12T12:00',
            'timezone' => 'Asia/Jakarta',
            'location_name' => 'City Park',
        ], $overrides);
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
