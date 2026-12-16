<?php

namespace Database\Seeders;

use App\Enums\CommunityRole;
use App\Models\Community;
use App\Models\User;
use Illuminate\Database\Seeder;

class RoleDemoSeeder extends Seeder
{
    public function run(): void
    {
        $community = Community::query()->firstOrCreate(['name' => 'Awurawurun Demo Community']);

        foreach ([
            ['Demo Owner', 'owner@awurawurun.test', 'OwnerPassword123!', CommunityRole::Owner],
            ['Demo Admin', 'admin@awurawurun.test', 'AdminPassword123!', CommunityRole::Admin],
        ] as [$name, $email, $password, $role]) {
            $user = User::query()->updateOrCreate(
                ['email' => $email],
                [
                    'name' => $name,
                    'password' => $password,
                    'email_verified_at' => now(),
                ],
            );
            $user->forceFill(['is_super_admin' => false])->save();

            $community->memberships()->updateOrCreate(
                ['user_id' => $user->id],
                ['role' => $role],
            );
        }
    }
}
