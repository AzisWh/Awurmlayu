<?php

namespace Tests\Feature;

use App\Enums\CommunityRole;
use App\Models\Community;
use App\Models\CommunityMembership;
use App\Models\RunningSchedule;
use App\Models\User;
use App\Services\OccurrenceGenerationService;
use App\Services\RecurringScheduleService;
use App\Services\RunningScheduleService;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ScheduleManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2026-12-12 12:00:00 UTC');
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    public function test_owner_and_admin_can_create_schedule_in_their_community(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);

        foreach ([CommunityRole::Owner, CommunityRole::Admin] as $role) {
            $user = $this->member($community, $role);
            $response = $this->actingAs($user)->post(route('schedules.store'), $this->scheduleData($community));

            $response->assertRedirect(route('schedules.index'));
            $this->assertDatabaseHas('running_schedules', [
                'community_id' => $community->id,
                'created_by' => $user->id,
                'title' => 'Saturday easy run',
                'starts_at' => '2026-12-19 23:00:00',
                'timezone' => 'Asia/Jakarta',
            ]);
        }
    }

    public function test_member_and_unassigned_users_cannot_access_schedule_management(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $member = $this->member($community, CommunityRole::Member);
        $unassigned = User::factory()->create();

        $this->actingAs($member)->get(route('schedules.index'))->assertForbidden();
        $this->actingAs($unassigned)->post(route('schedules.store'), $this->scheduleData($community))->assertForbidden();
    }

    public function test_owner_cannot_view_or_update_another_community_schedule(): void
    {
        $communityA = Community::query()->create(['name' => 'City Runners']);
        $communityB = Community::query()->create(['name' => 'Coastal Runners']);
        $ownerA = $this->member($communityA, CommunityRole::Owner);
        $ownerB = $this->member($communityB, CommunityRole::Owner);
        $schedule = $this->persistSchedule($communityB, $ownerB);

        $this->actingAs($ownerA)->get(route('schedules.show', $schedule))->assertForbidden();
        $this->actingAs($ownerA)->put(route('schedules.update', $schedule), $this->scheduleData($communityB))->assertForbidden();
    }

    public function test_super_admin_can_view_schedules_across_communities(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $admin = $this->member($community, CommunityRole::Admin);
        $schedule = $this->persistSchedule($community, $admin);
        $superAdmin = User::factory()->create();
        $superAdmin->forceFill(['is_super_admin' => true])->save();

        $this->actingAs($superAdmin)->get(route('schedules.show', $schedule))->assertOk();
    }

    public function test_schedule_validation_rejects_invalid_coordinates_and_timezone(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $data = $this->scheduleData($community);
        $data['latitude'] = 91;
        $data['timezone'] = 'not-a-timezone';

        $this->actingAs($owner)->from(route('schedules.create'))
            ->post(route('schedules.store'), $data)
            ->assertSessionHasErrors(['latitude', 'timezone']);
    }

    public function test_recurring_template_validation_requires_weekdays_for_weekly_frequency(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $data = $this->templateData(['frequency' => 'weekly', 'weekdays' => []]);
        $data['community_id'] = $community->id;

        $this->actingAs($owner)->from(route('recurring-schedules.create'))
            ->post(route('recurring-schedules.store'), $data)
            ->assertSessionHasErrors(['weekdays']);
    }

    public function test_owner_and_admin_can_create_recurring_templates_in_their_community(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);

        foreach ([CommunityRole::Owner, CommunityRole::Admin] as $role) {
            $user = $this->member($community, $role);
            $data = $this->templateData(['frequency' => 'weekly', 'weekdays' => [6]]);
            $data['community_id'] = $community->id;

            $this->actingAs($user)->post(route('recurring-schedules.store'), $data)
                ->assertRedirect(route('recurring-schedules.index'));
        }

        $this->assertDatabaseCount('recurring_schedules', 2);
        $this->assertDatabaseHas('running_schedules', ['community_id' => $community->id, 'recurring_schedule_id' => 1]);
    }

    public function test_recurring_schedule_index_filters_by_frequency(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $daily = app(RecurringScheduleService::class)->create($community, $owner, $this->templateData([
            'frequency' => 'daily', 'starts_on' => '2026-12-12', 'timezone' => 'UTC',
        ]));
        app(RecurringScheduleService::class)->create($community, $owner, $this->templateData([
            'frequency' => 'weekly', 'weekdays' => [6], 'starts_on' => '2026-12-12', 'timezone' => 'UTC',
        ]));

        $this->actingAs($owner)
            ->get(route('recurring-schedules.index', ['frequency' => 'daily']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('recurring-schedules/index')
                ->where('filters.frequency', 'daily')
                ->has('templates.data', 1)
                ->where('templates.data.0.id', $daily->id));
    }

    public function test_only_future_one_time_schedules_can_be_deleted(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $schedule = app(RunningScheduleService::class)->create($community, $owner, $this->scheduleData($community));

        $this->actingAs($owner)->delete(route('schedules.destroy', $schedule))->assertRedirect(route('schedules.index'));
        $this->assertDatabaseMissing('running_schedules', ['id' => $schedule->id]);

        $historical = app(RunningScheduleService::class)->create($community, $owner, array_replace($this->scheduleData($community), [
            'schedule_date' => '2026-12-10',
        ]));
        $this->actingAs($owner)->from(route('schedules.show', $historical))
            ->delete(route('schedules.destroy', $historical))
            ->assertRedirect(route('schedules.show', $historical))
            ->assertSessionHasErrors(['schedule']);
        $this->assertDatabaseHas('running_schedules', ['id' => $historical->id]);
    }

    public function test_daily_recurring_template_generates_idempotent_occurrences(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $template = app(RecurringScheduleService::class)->create($community, $owner, $this->templateData([
            'frequency' => 'daily', 'starts_on' => '2026-12-12', 'timezone' => 'UTC',
        ]));

        $this->assertSame(30, $template->occurrences()->count());
        Artisan::call('schedules:generate-occurrences');
        $this->assertSame(30, $template->occurrences()->count());
        $this->assertSame(0, app(OccurrenceGenerationService::class)->generate($template));
        $this->assertSame(30, $template->occurrences()->count());
        $this->assertDatabaseHas('running_schedules', [
            'recurring_schedule_id' => $template->id,
            'schedule_date' => '2026-12-12',
            'starts_at' => '2026-12-12 06:00:00',
        ]);
    }

    public function test_weekly_recurrence_generates_selected_weekdays_only(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $template = app(RecurringScheduleService::class)->create($community, $owner, $this->templateData([
            'frequency' => 'weekly', 'weekdays' => [1, 3], 'starts_on' => '2026-12-12', 'timezone' => 'UTC',
        ]));

        $dates = $template->occurrences()->orderBy('schedule_date')->pluck('schedule_date')->map(fn ($date): string => CarbonImmutable::parse($date)->toDateString())->all();
        $this->assertSame(['2026-12-14', '2026-12-16', '2026-12-21', '2026-12-23', '2026-12-28', '2026-12-30', '2027-01-04', '2027-01-06'], $dates);
    }

    public function test_monthly_recurrence_skips_months_without_selected_day(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $template = app(RecurringScheduleService::class)->create($community, $owner, $this->templateData([
            'frequency' => 'monthly', 'day_of_month' => 31, 'starts_on' => '2026-12-12', 'timezone' => 'UTC',
        ]));
        app(OccurrenceGenerationService::class)->generate($template, 60);

        $this->assertSame(['2026-12-31', '2027-01-31'], $template->occurrences()->orderBy('schedule_date')->pluck('schedule_date')->map(fn ($date): string => CarbonImmutable::parse($date)->toDateString())->all());
    }

    public function test_template_edits_do_not_rewrite_generated_occurrences_and_deactivation_preserves_them(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $service = app(RecurringScheduleService::class);
        $template = $service->create($community, $owner, $this->templateData([
            'frequency' => 'daily', 'starts_on' => '2026-12-12', 'timezone' => 'UTC',
        ]));
        $occurrence = $template->occurrences()->whereDate('schedule_date', '2026-12-13')->firstOrFail();
        $occurrence->status = 'completed';
        $occurrence->save();

        $data = $this->templateData([
            'frequency' => 'daily', 'starts_on' => '2026-12-12', 'timezone' => 'UTC', 'title' => 'Updated template',
        ]);
        $service->update($template, $data);
        $this->assertSame('Easy community run', $occurrence->refresh()->title);
        $this->assertSame('completed', $occurrence->status->value);

        $service->setActive($template, false);
        $this->assertSame(30, $template->occurrences()->count());
        $this->assertSame(0, app(OccurrenceGenerationService::class)->generate($template->refresh()));
        $this->assertDatabaseHas('running_schedules', ['id' => $occurrence->id, 'status' => 'completed']);
    }

    public function test_editing_or_cancelling_one_occurrence_does_not_change_template_or_other_occurrences(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $template = app(RecurringScheduleService::class)->create($community, $owner, $this->templateData([
            'frequency' => 'daily', 'starts_on' => '2026-12-12', 'timezone' => 'UTC',
        ]));
        $first = $template->occurrences()->whereDate('schedule_date', '2026-12-12')->firstOrFail();
        $second = $template->occurrences()->whereDate('schedule_date', '2026-12-13')->firstOrFail();

        $this->actingAs($owner)->put(route('schedules.update', $first), [
            'title' => 'Special location run', 'description' => '', 'start_time' => '07:30', 'timezone' => 'UTC',
            'duration_minutes' => null, 'location' => 'Park gate', 'latitude' => null, 'longitude' => null,
            'distance_km' => null, 'difficulty' => null,
        ])->assertRedirect(route('schedules.show', $first));
        $this->assertSame('Easy community run', $template->refresh()->title);
        $this->assertSame('Easy community run', $second->refresh()->title);
        $this->assertSame('Special location run', $first->refresh()->title);

        $this->actingAs($owner)->patch(route('schedules.cancel', $first))->assertRedirect();
        $this->assertSame('cancelled', $first->refresh()->status->value);
        $this->assertSame('scheduled', $second->refresh()->status->value);
    }

    public function test_member_can_read_only_own_community_schedule_api(): void
    {
        $communityA = Community::query()->create(['name' => 'City Runners']);
        $communityB = Community::query()->create(['name' => 'Coastal Runners']);
        $member = $this->member($communityA, CommunityRole::Member);
        $admin = $this->member($communityB, CommunityRole::Admin);
        $schedule = $this->persistSchedule($communityB, $admin);
        $token = $member->createToken('test phone')->plainTextToken;

        $this->withToken($token)->getJson("/api/v1/communities/{$communityB->id}/schedules")
            ->assertForbidden()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Forbidden');
        $this->withToken($token)->getJson("/api/v1/communities/{$communityA->id}/schedules/{$schedule->id}")
            ->assertNotFound()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Not found');
        $this->postJson("/api/v1/communities/{$communityA->id}/schedules", [])
            ->assertMethodNotAllowed()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Method not allowed');
    }

    public function test_unauthenticated_schedule_api_request_returns_json_401(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $this->getJson("/api/v1/communities/{$community->id}/schedules")->assertUnauthorized();
    }

    public function test_member_can_read_own_schedule_and_active_template_api(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $member = $this->member($community, CommunityRole::Member);
        $admin = $this->member($community, CommunityRole::Admin);
        $schedule = $this->persistSchedule($community, $admin);
        $active = app(RecurringScheduleService::class)->create($community, $admin, $this->templateData());
        $inactive = app(RecurringScheduleService::class)->create($community, $admin, $this->templateData(['title' => 'Inactive', 'is_active' => false]));
        $token = $member->createToken('test phone')->plainTextToken;

        $this->withToken($token)->getJson("/api/v1/communities/{$community->id}/schedules/{$schedule->id}")
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.title', 'Saturday easy run');
        $this->withToken($token)->getJson("/api/v1/communities/{$community->id}/recurring-schedules/{$active->id}")->assertOk();
        $this->withToken($token)->getJson("/api/v1/communities/{$community->id}/recurring-schedules/{$inactive->id}")->assertNotFound();
    }

    public function test_super_admin_cannot_bypass_running_schedule_lifecycle_restrictions(): void
    {
        $community = Community::query()->create(['name' => 'City Runners']);
        $owner = $this->member($community, CommunityRole::Owner);
        $superAdmin = User::factory()->create();
        $superAdmin->forceFill(['is_super_admin' => true])->save();
        $scheduleService = app(RunningScheduleService::class);

        // Terminal schedules (cancelled and completed) cannot be edited, transitioned again, or deleted by Super Admin.
        foreach (['cancelled', 'completed'] as $terminalAction) {
            $schedule = $scheduleService->create($community, $owner, $this->scheduleData($community));
            $terminalAction === 'cancelled'
                ? $scheduleService->cancel($schedule)
                : $scheduleService->complete($schedule);

            $this->actingAs($superAdmin)->get(route('schedules.show', $schedule))
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page->where('schedule.can_delete', false));

            $this->actingAs($superAdmin)->get(route('schedules.edit', $schedule))
                ->assertRedirect(route('schedules.show', $schedule))
                ->assertSessionHasErrors(['status']);

            $this->actingAs($superAdmin)->from(route('schedules.show', $schedule))
                ->put(route('schedules.update', $schedule), $this->scheduleData($community))
                ->assertRedirect(route('schedules.show', $schedule))
                ->assertSessionHasErrors(['status']);

            $this->actingAs($superAdmin)->from(route('schedules.show', $schedule))
                ->patch(route('schedules.cancel', $schedule))
                ->assertRedirect(route('schedules.show', $schedule))
                ->assertSessionHasErrors(['status']);

            $this->actingAs($superAdmin)->from(route('schedules.show', $schedule))
                ->patch(route('schedules.complete', $schedule))
                ->assertRedirect(route('schedules.show', $schedule))
                ->assertSessionHasErrors(['status']);

            $this->actingAs($superAdmin)->from(route('schedules.show', $schedule))
                ->delete(route('schedules.destroy', $schedule))
                ->assertRedirect(route('schedules.show', $schedule))
                ->assertSessionHasErrors(['schedule']);

            $this->assertSame($terminalAction, $schedule->refresh()->status->value);
            $this->assertDatabaseHas('running_schedules', ['id' => $schedule->id]);
        }

        // Past one-time schedule and recurring occurrence cannot be deleted by Super Admin.
        $past = $scheduleService->create($community, $owner, array_replace($this->scheduleData($community), [
            'schedule_date' => '2026-12-10',
        ]));
        $this->actingAs($superAdmin)->from(route('schedules.show', $past))
            ->delete(route('schedules.destroy', $past))
            ->assertRedirect(route('schedules.show', $past))
            ->assertSessionHasErrors(['schedule']);
        $this->assertDatabaseHas('running_schedules', ['id' => $past->id]);

        $template = app(RecurringScheduleService::class)->create($community, $owner, $this->templateData([
            'frequency' => 'daily', 'starts_on' => '2026-12-15', 'timezone' => 'UTC',
        ]));
        $occurrence = $template->occurrences()->orderBy('schedule_date')->firstOrFail();
        $this->actingAs($superAdmin)->from(route('schedules.show', $occurrence))
            ->delete(route('schedules.destroy', $occurrence))
            ->assertRedirect(route('schedules.show', $occurrence))
            ->assertSessionHasErrors(['schedule']);
        $this->assertDatabaseHas('running_schedules', ['id' => $occurrence->id]);

        // Super Admin retains global authority to manage valid future scheduled one-time activities.
        $future = $scheduleService->create($community, $owner, $this->scheduleData($community));
        $this->actingAs($superAdmin)->delete(route('schedules.destroy', $future))
            ->assertRedirect(route('schedules.index'));
        $this->assertDatabaseMissing('running_schedules', ['id' => $future->id]);
    }

    public function test_role_isolation_and_lifecycle_errors_across_owner_admin_and_member_schedules(): void
    {
        $communityA = Community::query()->create(['name' => 'City Runners']);
        $communityB = Community::query()->create(['name' => 'Coastal Runners']);
        $ownerA = $this->member($communityA, CommunityRole::Owner);
        $adminA = $this->member($communityA, CommunityRole::Admin);
        $memberA = $this->member($communityA, CommunityRole::Member);
        $ownerB = $this->member($communityB, CommunityRole::Owner);
        $adminB = $this->member($communityB, CommunityRole::Admin);
        $schedule = app(RunningScheduleService::class)->create($communityA, $ownerA, $this->scheduleData($communityA));

        foreach ([$ownerB, $adminB, $memberA] as $unauthorized) {
            $this->actingAs($unauthorized)->get(route('schedules.show', $schedule))->assertForbidden();
            $this->actingAs($unauthorized)->get(route('schedules.edit', $schedule))->assertForbidden();
            $this->actingAs($unauthorized)->put(route('schedules.update', $schedule), $this->scheduleData($communityA))->assertForbidden();
            $this->actingAs($unauthorized)->patch(route('schedules.cancel', $schedule))->assertForbidden();
            $this->actingAs($unauthorized)->patch(route('schedules.complete', $schedule))->assertForbidden();
            $this->actingAs($unauthorized)->delete(route('schedules.destroy', $schedule))->assertForbidden();
        }

        // Own-community Admin can complete a scheduled activity and then receives controlled validation errors on further edits/transitions.
        $this->actingAs($adminA)->patch(route('schedules.complete', $schedule))->assertRedirect();
        $this->assertSame('completed', $schedule->refresh()->status->value);

        $this->actingAs($adminA)->get(route('schedules.edit', $schedule))
            ->assertRedirect(route('schedules.show', $schedule))
            ->assertSessionHasErrors(['status']);
        $this->actingAs($adminA)->from(route('schedules.show', $schedule))
            ->patch(route('schedules.cancel', $schedule))
            ->assertRedirect(route('schedules.show', $schedule))
            ->assertSessionHasErrors(['status']);
    }

    /** @return array<string, mixed> */
    private function scheduleData(Community $community): array
    {
        return [
            'community_id' => $community->id,
            'title' => 'Saturday easy run',
            'description' => 'Easy pace.',
            'schedule_date' => '2026-12-20',
            'start_time' => '06:00',
            'timezone' => 'Asia/Jakarta',
            'duration_minutes' => 60,
            'location' => 'Town park',
            'latitude' => -6.2,
            'longitude' => 106.8,
            'distance_km' => 5,
            'difficulty' => 'beginner',
        ];
    }

    /** @param array<string, mixed> $overrides
     * @return array<string, mixed>
     */
    private function templateData(array $overrides = []): array
    {
        return array_replace([
            'title' => 'Easy community run',
            'description' => null,
            'start_time' => '06:00',
            'duration_minutes' => 60,
            'location' => 'Town park',
            'latitude' => null,
            'longitude' => null,
            'distance_km' => 5,
            'difficulty' => 'beginner',
            'frequency' => 'daily',
            'weekdays' => null,
            'day_of_month' => null,
            'starts_on' => '2026-12-12',
            'ends_on' => null,
            'timezone' => 'UTC',
            'is_active' => true,
        ], $overrides);
    }

    private function member(Community $community, CommunityRole $role): User
    {
        $user = User::factory()->create();
        CommunityMembership::query()->create([
            'user_id' => $user->id,
            'community_id' => $community->id,
            'role' => $role,
        ]);

        return $user;
    }

    private function persistSchedule(Community $community, User $creator): RunningSchedule
    {
        $data = $this->scheduleData($community);
        unset($data['community_id'], $data['start_time']);
        $data['starts_at'] = '2026-12-18 23:00:00';
        $data['created_by'] = $creator->id;

        return $community->runningSchedules()->create($data);
    }
}
