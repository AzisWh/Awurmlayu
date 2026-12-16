<?php

namespace Tests\Feature\Database;

use App\Enums\CommunityRole;
use App\Models\Community;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class RoleDemoSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeder_creates_owner_and_admin_accounts_and_is_idempotent(): void
    {
        $this->seed();
        $this->seed();

        $this->assertDatabaseCount('users', 2);
        $this->assertDatabaseCount('communities', 1);
        $this->assertDatabaseCount('community_memberships', 2);

        $owner = User::query()->where('email', 'owner@awurawurun.test')->firstOrFail();
        $admin = User::query()->where('email', 'admin@awurawurun.test')->firstOrFail();
        $community = Community::query()->firstOrFail();

        $this->assertNotNull($owner->email_verified_at);
        $this->assertTrue(Hash::check('OwnerPassword123!', $owner->password));
        $this->assertDatabaseHas('community_memberships', [
            'user_id' => $owner->id,
            'community_id' => $community->id,
            'role' => CommunityRole::Owner->value,
        ]);
        $this->assertDatabaseHas('community_memberships', [
            'user_id' => $admin->id,
            'community_id' => $community->id,
            'role' => CommunityRole::Admin->value,
        ]);
        $this->assertDatabaseMissing('users', ['email' => 'member@awurawurun.test']);
    }
}
