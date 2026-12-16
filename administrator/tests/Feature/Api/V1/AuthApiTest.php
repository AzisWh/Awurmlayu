<?php

namespace Tests\Feature\Api\V1;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Tests\TestCase;

class AuthApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_mobile_login_issues_a_hashed_personal_access_token(): void
    {
        $user = User::factory()->create();

        $response = $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'password',
            'device_name' => 'iPhone',
        ]);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('message', 'Login successful')
            ->assertJsonPath('data.user.id', $user->id)
            ->assertJsonPath('data.user.email', $user->email)
            ->assertJsonMissingPath('data.user.password');

        $token = $response->json('data.token');
        [$tokenId, $plainTextToken] = explode('|', $token, 2);

        $this->assertDatabaseHas('personal_access_tokens', [
            'id' => $tokenId,
            'name' => 'iPhone',
            'tokenable_id' => $user->id,
            'token' => hash('sha256', $plainTextToken),
        ]);
    }

    public function test_mobile_login_rejects_invalid_credentials(): void
    {
        $user = User::factory()->create();

        $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'wrong-password',
            'device_name' => 'iPhone',
        ])->assertUnauthorized()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Invalid credentials')
            ->assertJsonPath('errors', null);
    }

    public function test_mobile_login_validates_missing_credentials(): void
    {
        $this->postJson('/api/v1/auth/login', [])
            ->assertUnprocessable()
            ->assertJsonPath('success', false)
            ->assertJsonStructure(['errors' => ['email', 'password', 'device_name']]);
    }

    public function test_me_rejects_missing_and_invalid_tokens(): void
    {
        $this->getJson('/api/v1/me')
            ->assertUnauthorized()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Unauthenticated')
            ->assertJsonPath('errors', null);

        $this->withToken('invalid-token')->getJson('/api/v1/me')->assertUnauthorized();
    }

    public function test_authenticated_user_can_read_their_safe_profile(): void
    {
        $user = User::factory()->create();
        $token = $this->loginForToken($user, 'iPhone');

        $this->withToken($token)->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('message', 'Profile retrieved')
            ->assertJsonPath('data.user.id', $user->id)
            ->assertJsonPath('data.user.name', $user->name)
            ->assertJsonPath('data.user.email', $user->email)
            ->assertJsonMissingPath('data.user.password')
            ->assertJsonMissingPath('data.user.two_factor_secret');
    }

    public function test_mobile_login_does_not_require_email_verification(): void
    {
        $user = User::factory()->unverified()->create();

        $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'password',
            'device_name' => 'Android phone',
        ])->assertOk();
    }

    public function test_logout_revokes_only_the_current_token(): void
    {
        $user = User::factory()->create();
        $tokenA = $this->loginForToken($user, 'first device');
        $tokenB = $this->loginForToken($user, 'second device');

        $this->withToken($tokenA)->postJson('/api/v1/auth/logout')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('message', 'Logout successful');

        $this->assertDatabaseCount('personal_access_tokens', 1);
        Auth::forgetGuards();
        $this->withToken($tokenA)->getJson('/api/v1/me')->assertUnauthorized();
        $this->withToken($tokenB)->getJson('/api/v1/me')->assertOk();
    }

    public function test_mobile_login_is_rate_limited(): void
    {
        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/v1/auth/login', [
                'email' => 'missing@example.com',
                'password' => 'wrong-password',
                'device_name' => 'iPhone',
            ])->assertUnauthorized();
        }

        $this->postJson('/api/v1/auth/login', [
            'email' => 'missing@example.com',
            'password' => 'wrong-password',
            'device_name' => 'iPhone',
        ])->assertTooManyRequests()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Too Many Attempts.');
    }

    private function loginForToken(User $user, string $deviceName): string
    {
        return $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'password',
            'device_name' => $deviceName,
        ])->assertOk()->json('data.token');
    }
}
