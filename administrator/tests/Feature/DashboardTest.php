<?php

namespace Tests\Feature;

use App\Enums\CommunityRole;
use App\Models\Community;
use App\Models\CommunityMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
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
}
