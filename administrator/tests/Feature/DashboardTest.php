<?php

namespace Tests\Feature;

use App\Enums\CommunityRole;
use App\Enums\EventStatus;
use App\Models\Community;
use App\Models\CommunityMembership;
use App\Models\Event;
use App\Models\User;
use App\Services\RecurringScheduleService;
use App\Services\RunningScheduleService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_home_redirects_to_the_dashboard()
    {
        $this->get(route('home'))->assertRedirect(route('dashboard'));
    }

    public function test_guests_are_redirected_to_the_login_page()
    {
        $response = $this->get(route('dashboard'));
        $response->assertRedirect(route('login'));
    }

    public function test_authenticated_users_can_visit_the_dashboard()
    {
        $user = User::factory()->create();
        $community = Community::query()->create(['name' => 'Test Community']);
        CommunityMembership::query()->create([
            'user_id' => $user->id,
            'community_id' => $community->id,
            'role' => CommunityRole::Owner,
        ]);
        $this->actingAs($user);

        $response = $this->get(route('dashboard'));
        $response->assertOk();
    }

    public function test_unverified_users_are_redirected_to_email_verification()
    {
        $this->actingAs(User::factory()->unverified()->create());

        $this->get(route('dashboard'))->assertRedirect('/email/verify');
    }

    public function test_dashboard_overview_totals_are_scoped_to_authorized_communities(): void
    {
        $communityA = Community::factory()->create(['name' => 'Alpha Runners']);
        $communityB = Community::factory()->create(['name' => 'Beta Runners']);
        $ownerA = User::factory()->create();
        $ownerB = User::factory()->create();
        $superAdmin = User::factory()->create();
        $superAdmin->forceFill(['is_super_admin' => true])->save();

        CommunityMembership::query()->create([
            'user_id' => $ownerA->id,
            'community_id' => $communityA->id,
            'role' => CommunityRole::Owner,
        ]);
        CommunityMembership::query()->create([
            'user_id' => $ownerB->id,
            'community_id' => $communityB->id,
            'role' => CommunityRole::Owner,
        ]);

        // Community A: 1 one-time schedule, 1 inactive recurring template (0 generated rows), 1 published event.
        app(RunningScheduleService::class)->create($communityA, $ownerA, [
            'title' => 'Alpha Run',
            'description' => null,
            'schedule_date' => '2027-02-01',
            'start_time' => '06:00',
            'timezone' => 'UTC',
            'duration_minutes' => 45,
            'location' => 'Park',
            'latitude' => null,
            'longitude' => null,
            'distance_km' => 5,
            'difficulty' => 'beginner',
        ]);
        app(RecurringScheduleService::class)->create($communityA, $ownerA, [
            'title' => 'Alpha Weekly',
            'description' => null,
            'start_time' => '06:00',
            'duration_minutes' => 45,
            'location' => 'Park',
            'latitude' => null,
            'longitude' => null,
            'distance_km' => 5,
            'difficulty' => 'beginner',
            'frequency' => 'weekly',
            'weekdays' => [6],
            'day_of_month' => null,
            'starts_on' => '2027-02-01',
            'ends_on' => null,
            'timezone' => 'UTC',
            'is_active' => false,
        ]);
        Event::query()->create([
            'community_id' => $communityA->id,
            'title' => 'Alpha 10K',
            'slug' => 'alpha-10k',
            'location_name' => 'City Park',
            'starts_at' => '2027-03-01 01:00:00',
            'ends_at' => '2027-03-01 04:00:00',
            'timezone' => 'Asia/Jakarta',
            'status' => EventStatus::Published,
            'published_at' => now('UTC'),
            'created_by' => $ownerA->id,
        ]);

        // Community B: 1 draft event + 1 schedule (must NOT appear in Owner A totals).
        app(RunningScheduleService::class)->create($communityB, $ownerB, [
            'title' => 'Beta Run',
            'description' => null,
            'schedule_date' => '2027-02-05',
            'start_time' => '06:00',
            'timezone' => 'UTC',
            'duration_minutes' => 60,
            'location' => 'Beach',
            'latitude' => null,
            'longitude' => null,
            'distance_km' => 10,
            'difficulty' => 'intermediate',
        ]);
        Event::query()->create([
            'community_id' => $communityB->id,
            'title' => 'Beta Draft',
            'slug' => 'beta-draft',
            'location_name' => 'Harbor',
            'starts_at' => '2027-04-01 01:00:00',
            'ends_at' => '2027-04-01 04:00:00',
            'timezone' => 'Asia/Jakarta',
            'status' => EventStatus::Draft,
            'created_by' => $ownerB->id,
        ]);

        $this->actingAs($ownerA)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard')
                ->where('overview.communities.total', 1)
                ->where('overview.communities.active', 1)
                ->where('overview.communities.members_total', 1)
                ->where('overview.running_schedules.total', 1)
                ->where('overview.running_schedules.upcoming', 1)
                ->where('overview.recurring_schedules.total', 1)
                ->where('overview.recurring_schedules.inactive', 1)
                ->where('overview.events.total', 1)
                ->where('overview.events.published', 1)
                ->where('overview.events.draft', 0)
                ->has('community_breakdown', 1)
                ->where('community_breakdown.0.id', $communityA->id)
            );

        $this->actingAs($superAdmin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('overview.communities.total', 2)
                ->where('overview.communities.members_total', 2)
                ->where('overview.running_schedules.total', 2)
                ->where('overview.recurring_schedules.total', 1)
                ->where('overview.events.total', 2)
                ->where('overview.events.published', 1)
                ->where('overview.events.draft', 1)
                ->has('community_breakdown', 2)
            );
    }
}
