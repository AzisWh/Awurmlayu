<?php

namespace Tests\Feature\Api\V1;

use App\Enums\CommunityRole;
use App\Models\Community;
use App\Models\CommunityMembership;
use App\Models\User;
use App\Services\RecurringScheduleService;
use App\Services\RunningScheduleService;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Symfony\Component\HttpFoundation\Response;
use Tests\TestCase;

class CommunityDiscoveryApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2026-12-17 12:00:00 UTC');
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    public function test_unauthenticated_community_discovery_requests_return_json_401(): void
    {
        $community = Community::factory()->create();

        $this->getJson('/api/v1/communities')
            ->assertUnauthorized()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Unauthenticated')
            ->assertJsonPath('errors', null);

        $this->getJson("/api/v1/communities/{$community->id}")
            ->assertUnauthorized()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Unauthenticated')
            ->assertJsonPath('errors', null);
    }

    public function test_member_can_list_only_their_active_communities_with_membership_context(): void
    {
        $communityA = Community::factory()->create(['name' => 'Alpha Runners', 'description' => 'Morning track']);
        $communityB = Community::factory()->create(['name' => 'Beta Runners', 'description' => 'Evening trail']);
        $archived = Community::factory()->archived()->create(['name' => 'Archived Club']);
        $unrelated = Community::factory()->create(['name' => 'Unrelated Club']);

        $user = User::factory()->create();
        $this->member($communityA, CommunityRole::Member, $user);
        $this->member($communityB, CommunityRole::Admin, $user);
        $this->member($archived, CommunityRole::Owner, $user);
        $this->member($communityA, CommunityRole::Owner);
        $this->member($unrelated, CommunityRole::Owner);

        $token = $user->createToken('iPhone')->plainTextToken;

        $response = $this->withToken($token)->getJson('/api/v1/communities');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('message', 'Communities retrieved.')
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $communityA->id)
            ->assertJsonPath('data.0.name', 'Alpha Runners')
            ->assertJsonPath('data.0.description', 'Morning track')
            ->assertJsonPath('data.0.members_count', 2)
            ->assertJsonPath('data.0.membership.role', 'member')
            ->assertJsonPath('data.1.id', $communityB->id)
            ->assertJsonPath('data.1.membership.role', 'admin')
            ->assertJsonStructure([
                'success',
                'message',
                'data' => [
                    '*' => [
                        'id',
                        'name',
                        'description',
                        'members_count',
                        'membership' => ['role', 'joined_at'],
                        'created_at',
                        'updated_at',
                    ],
                ],
                'links' => ['first', 'last', 'prev', 'next'],
                'meta' => ['current_page', 'last_page', 'per_page', 'total'],
            ])
            ->assertJsonMissingPath('data.0.memberships')
            ->assertJsonMissingPath('data.0.archived_at');

        // Unassigned user receives an empty active list.
        $unassigned = User::factory()->create();
        $unassignedToken = $unassigned->createToken('Android')->plainTextToken;

        $this->apiGet($unassignedToken, '/api/v1/communities')
            ->assertOk()
            ->assertJsonCount(0, 'data')
            ->assertJsonPath('meta.total', 0);
    }

    public function test_me_endpoint_includes_active_membership_context_with_joined_at_and_no_sensitive_fields(): void
    {
        $active = Community::factory()->create(['name' => 'Active Runners']);
        $archived = Community::factory()->archived()->create(['name' => 'Old Runners']);
        $user = User::factory()->create();
        $this->member($active, CommunityRole::Member, $user);
        $this->member($archived, CommunityRole::Owner, $user);

        $token = $user->createToken('iPhone')->plainTextToken;

        $this->withToken($token)->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('message', 'Profile retrieved')
            ->assertJsonCount(1, 'data.user.community_memberships')
            ->assertJsonPath('data.user.community_memberships.0.community_id', $active->id)
            ->assertJsonPath('data.user.community_memberships.0.community_name', 'Active Runners')
            ->assertJsonPath('data.user.community_memberships.0.role', 'member')
            ->assertJsonPath('data.user.community_memberships.0.community.id', $active->id)
            ->assertJsonPath('data.user.community_memberships.0.community.name', 'Active Runners')
            ->assertJsonStructure([
                'data' => [
                    'user' => [
                        'id',
                        'name',
                        'email',
                        'is_super_admin',
                        'global_role',
                        'community_memberships' => [
                            '*' => ['id', 'community_id', 'community_name', 'role', 'joined_at', 'community' => ['id', 'name']],
                        ],
                    ],
                ],
            ])
            ->assertJsonMissingPath('data.user.password')
            ->assertJsonMissingPath('data.user.two_factor_secret')
            ->assertJsonMissingPath('data.user.remember_token');
    }

    public function test_community_detail_enforces_membership_boundary_and_hides_archived_communities(): void
    {
        $communityA = Community::factory()->create(['name' => 'Alpha Runners', 'description' => 'City loop']);
        $communityB = Community::factory()->create(['name' => 'Beta Runners']);
        $archived = Community::factory()->archived()->create(['name' => 'Archived Runners']);

        $memberA = $this->member($communityA, CommunityRole::Member);
        $this->member($archived, CommunityRole::Owner, $memberA);
        $unassigned = User::factory()->create();
        $superAdmin = $this->superAdmin();

        $memberToken = $memberA->createToken('iPhone')->plainTextToken;
        $unassignedToken = $unassigned->createToken('Android')->plainTextToken;
        $superToken = $superAdmin->createToken('Super')->plainTextToken;

        // Member can view their own active community.
        $this->apiGet($memberToken, "/api/v1/communities/{$communityA->id}")
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('message', 'Community retrieved.')
            ->assertJsonPath('data.id', $communityA->id)
            ->assertJsonPath('data.name', 'Alpha Runners')
            ->assertJsonPath('data.description', 'City loop')
            ->assertJsonPath('data.members_count', 1)
            ->assertJsonPath('data.membership.role', 'member');

        // Member cannot access an unrelated community.
        $this->apiGet($memberToken, "/api/v1/communities/{$communityB->id}")
            ->assertForbidden()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Forbidden')
            ->assertJsonPath('errors', null);

        // Unassigned user receives 403 even on an archived community (auth before state check).
        $this->apiGet($unassignedToken, "/api/v1/communities/{$archived->id}")
            ->assertForbidden();

        // Authorized member and Super Admin receive 404 on archived community details.
        $this->apiGet($memberToken, "/api/v1/communities/{$archived->id}")
            ->assertNotFound()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Not found');

        $this->apiGet($superToken, "/api/v1/communities/{$archived->id}")
            ->assertNotFound();

        // Super Admin retains platform-wide read access to active communities.
        $this->apiGet($superToken, "/api/v1/communities/{$communityB->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $communityB->id)
            ->assertJsonPath('data.membership', null);

        $this->apiGet($superToken, '/api/v1/communities')
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_community_discovery_supports_search_pagination_bounds_and_validation(): void
    {
        $user = User::factory()->create();
        $first = Community::factory()->create(['name' => 'Alpha Track']);
        $second = Community::factory()->create(['name' => 'Bravo Trail']);
        $third = Community::factory()->create(['name' => 'Charlie Road']);

        foreach ([$first, $second, $third] as $community) {
            $this->member($community, CommunityRole::Member, $user);
        }

        $token = $user->createToken('iPhone')->plainTextToken;

        $this->withToken($token)->getJson('/api/v1/communities?search=Bravo')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $second->id);

        $this->withToken($token)->getJson('/api/v1/communities?per_page=2&page=2')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $third->id)
            ->assertJsonPath('meta.per_page', 2)
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('meta.total', 3);

        $this->withToken($token)->getJson('/api/v1/communities?per_page=51')
            ->assertUnprocessable()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Validation failed')
            ->assertJsonStructure(['errors' => ['per_page']]);

        $this->withToken($token)->getJson('/api/v1/communities?page=0&per_page=0')
            ->assertUnprocessable()
            ->assertJsonStructure(['errors' => ['page', 'per_page']]);

        $this->withToken($token)->postJson('/api/v1/communities', ['name' => 'Blocked'])
            ->assertMethodNotAllowed()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Method not allowed');
    }

    public function test_community_listing_avoids_n_plus_one_queries(): void
    {
        $user = User::factory()->create();
        for ($i = 1; $i <= 10; $i++) {
            $community = Community::factory()->create(['name' => "Club {$i}"]);
            $this->member($community, CommunityRole::Member, $user);
        }

        $token = $user->createToken('iPhone')->plainTextToken;

        DB::flushQueryLog();
        DB::enableQueryLog();

        $this->withToken($token)->getJson('/api/v1/communities?per_page=10')->assertOk();

        $queryCount = count(DB::getQueryLog());
        DB::disableQueryLog();

        // Auth token + user + pagination count + communities + eager memberships = <= 6 queries total (no per-row queries).
        $this->assertLessThanOrEqual(6, $queryCount);
    }

    public function test_schedule_and_recurring_schedule_apis_enforce_roles_cross_community_and_archived_rules(): void
    {
        $communityA = Community::factory()->create(['name' => 'Alpha Runners']);
        $communityB = Community::factory()->create(['name' => 'Beta Runners']);
        $archived = Community::factory()->archived()->create(['name' => 'Archived Club']);

        $ownerA = $this->member($communityA, CommunityRole::Owner);
        $adminA = $this->member($communityA, CommunityRole::Admin);
        $memberA = $this->member($communityA, CommunityRole::Member);
        $ownerB = $this->member($communityB, CommunityRole::Owner);
        $archivedOwner = $this->member($archived, CommunityRole::Owner);
        $superAdmin = $this->superAdmin();

        $scheduleA = app(RunningScheduleService::class)->create($communityA, $ownerA, [
            'title' => 'Alpha Morning Run',
            'description' => 'Easy pace',
            'schedule_date' => '2026-12-20',
            'start_time' => '06:00',
            'timezone' => 'Asia/Jakarta',
            'duration_minutes' => 60,
            'location' => 'City Park',
            'latitude' => -6.2,
            'longitude' => 106.8,
            'distance_km' => 5,
            'difficulty' => 'beginner',
        ]);
        $scheduleB = app(RunningScheduleService::class)->create($communityB, $ownerB, [
            'title' => 'Beta Night Run',
            'description' => null,
            'schedule_date' => '2026-12-21',
            'start_time' => '19:00',
            'timezone' => 'Asia/Jakarta',
            'duration_minutes' => 45,
            'location' => 'Harbor',
            'latitude' => null,
            'longitude' => null,
            'distance_km' => 6,
            'difficulty' => 'intermediate',
        ]);
        $archivedSchedule = app(RunningScheduleService::class)->create($archived, $archivedOwner, [
            'title' => 'Archived Run',
            'description' => null,
            'schedule_date' => '2026-12-22',
            'start_time' => '06:00',
            'timezone' => 'UTC',
            'duration_minutes' => 30,
            'location' => 'Track',
            'latitude' => null,
            'longitude' => null,
            'distance_km' => 3,
            'difficulty' => 'beginner',
        ]);

        $activeTemplateA = app(RecurringScheduleService::class)->create($communityA, $ownerA, [
            'title' => 'Alpha Weekly',
            'description' => null,
            'start_time' => '06:00',
            'duration_minutes' => 60,
            'location' => 'City Park',
            'latitude' => null,
            'longitude' => null,
            'distance_km' => 5,
            'difficulty' => 'beginner',
            'frequency' => 'weekly',
            'weekdays' => [6],
            'day_of_month' => null,
            'starts_on' => '2026-12-17',
            'ends_on' => null,
            'timezone' => 'UTC',
            'is_active' => true,
        ]);
        $inactiveTemplateA = app(RecurringScheduleService::class)->create($communityA, $ownerA, [
            'title' => 'Alpha Paused',
            'description' => null,
            'start_time' => '06:00',
            'duration_minutes' => 60,
            'location' => 'City Park',
            'latitude' => null,
            'longitude' => null,
            'distance_km' => 5,
            'difficulty' => 'beginner',
            'frequency' => 'daily',
            'weekdays' => null,
            'day_of_month' => null,
            'starts_on' => '2026-12-17',
            'ends_on' => null,
            'timezone' => 'UTC',
            'is_active' => false,
        ]);
        $archivedTemplate = app(RecurringScheduleService::class)->create($archived, $archivedOwner, [
            'title' => 'Archived Template',
            'description' => null,
            'start_time' => '06:00',
            'duration_minutes' => 30,
            'location' => 'Track',
            'latitude' => null,
            'longitude' => null,
            'distance_km' => 3,
            'difficulty' => 'beginner',
            'frequency' => 'daily',
            'weekdays' => null,
            'day_of_month' => null,
            'starts_on' => '2026-12-17',
            'ends_on' => null,
            'timezone' => 'UTC',
            'is_active' => true,
        ]);

        // Owner, Admin, and Member can all read schedules in their own active community.
        foreach ([$ownerA, $adminA, $memberA] as $actor) {
            $token = $actor->createToken('test')->plainTextToken;

            $this->apiGet($token, "/api/v1/communities/{$communityA->id}/schedules?search=Alpha+Morning&status=scheduled")
                ->assertOk()
                ->assertJsonPath('success', true)
                ->assertJsonPath('data.0.id', $scheduleA->id);

            $this->apiGet($token, "/api/v1/communities/{$communityA->id}/schedules/{$scheduleA->id}")
                ->assertOk()
                ->assertJsonPath('data.id', $scheduleA->id);

            // Cross-community schedule ID substitution returns 404.
            $this->apiGet($token, "/api/v1/communities/{$communityA->id}/schedules/{$scheduleB->id}")
                ->assertNotFound();

            // Foreign community returns 403.
            $this->apiGet($token, "/api/v1/communities/{$communityB->id}/schedules")
                ->assertForbidden();
        }

        // Owner/Admin/Super Admin can see inactive recurring templates; Member cannot.
        $ownerToken = $ownerA->createToken('owner')->plainTextToken;
        $memberToken = $memberA->createToken('member')->plainTextToken;
        $superToken = $superAdmin->createToken('super')->plainTextToken;

        $this->apiGet($ownerToken, "/api/v1/communities/{$communityA->id}/recurring-schedules?active=0")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $inactiveTemplateA->id);

        $this->apiGet($memberToken, "/api/v1/communities/{$communityA->id}/recurring-schedules")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $activeTemplateA->id);

        $this->apiGet($memberToken, "/api/v1/communities/{$communityA->id}/recurring-schedules/{$inactiveTemplateA->id}")
            ->assertNotFound();

        // Archived community schedule & recurring schedule reads return 404 for authorized actors (including Super Admin) and 403 for non-members.
        $archivedOwnerToken = $archivedOwner->createToken('archived')->plainTextToken;

        foreach ([$archivedOwnerToken, $superToken] as $authorizedToken) {
            $this->apiGet($authorizedToken, "/api/v1/communities/{$archived->id}/schedules")->assertNotFound();
            $this->apiGet($authorizedToken, "/api/v1/communities/{$archived->id}/schedules/{$archivedSchedule->id}")->assertNotFound();
            $this->apiGet($authorizedToken, "/api/v1/communities/{$archived->id}/recurring-schedules")->assertNotFound();
            $this->apiGet($authorizedToken, "/api/v1/communities/{$archived->id}/recurring-schedules/{$archivedTemplate->id}")->assertNotFound();
        }

        $this->apiGet($memberToken, "/api/v1/communities/{$archived->id}/schedules")->assertForbidden();

        // Invalid schedule filter returns 422.
        $this->apiGet($memberToken, "/api/v1/communities/{$communityA->id}/schedules?status=invalid")
            ->assertUnprocessable()
            ->assertJsonStructure(['errors' => ['status']]);
    }

    /** @return TestResponse<Response> */
    private function apiGet(string $token, string $uri): TestResponse
    {
        Auth::forgetGuards();

        return $this->withToken($token)->getJson($uri);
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
