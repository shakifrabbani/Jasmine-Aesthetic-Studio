<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * The API's general rate limit (QA 2026-12-02): the public website asks for
 * several things per page, so a visitor's limit leaves room for browsing even
 * when many visitors share one mobile-network IP; signed-in accounts are
 * counted each on their own, never together with everyone at the same IP.
 */
class RateLimitTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_visitor_may_browse_many_pages_a_minute(): void
    {
        $first = $this->getJson('/api/v1/public/settings')->assertOk();
        $this->assertSame('300', $first->headers->get('X-RateLimit-Limit'));

        // Sixty pages' worth of the website's shared requests, from one IP, in one minute.
        for ($i = 0; $i < 70; $i++) {
            $this->getJson('/api/v1/public/branches')->assertOk();
        }
        $this->assertSame('228', $this->getJson('/api/v1/public/footer')->assertOk()->headers->get('X-RateLimit-Remaining'));
    }

    public function test_a_visitor_flooding_the_api_is_stopped(): void
    {
        for ($i = 0; $i < 300; $i++) {
            $this->getJson('/api/v1/public/settings');
        }
        $this->getJson('/api/v1/public/settings')->assertStatus(429);
    }

    public function test_signed_in_accounts_are_counted_each_on_their_own(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->branchAdmin($this->defaultBranch)->create();

        Sanctum::actingAs($owner, ['*']);
        $this->getJson('/api/v1/auth/me')->assertOk()->assertHeader('X-RateLimit-Limit', '240');
        for ($i = 0; $i < 9; $i++) {
            $this->getJson('/api/v1/auth/me');
        }
        $this->assertSame('229', $this->getJson('/api/v1/auth/me')->headers->get('X-RateLimit-Remaining'));

        // Same IP, another account: its own count, untouched by the first one's.
        Sanctum::actingAs($other, ['*']);
        $this->assertSame('239', $this->getJson('/api/v1/auth/me')->headers->get('X-RateLimit-Remaining'));
    }

    /** QA 2026-12-02: an email sent as a list made the sign-in limiter fail with a server error before validation ran. */
    public function test_a_sign_in_with_a_list_for_an_email_is_refused_not_a_server_error(): void
    {
        $this->postJson('/api/v1/auth/login', ['email' => ['a@b.co'], 'password' => ['x' => 1]])->assertStatus(422);
        $this->postJson('/api/v1/auth/forgot-password', ['email' => ['a@b.co']])->assertStatus(422);
        $this->postJson('/api/v1/auth/reset-password', ['email' => 42, 'password' => true])->assertStatus(422);
        $this->postJson('/api/v1/auth/login', ['phone' => ['1'], 'password' => 'x'])->assertStatus(422);
        $this->postJson('/api/v1/auth/login', ['email' => 7, 'password' => 'x'])->assertStatus(422);
        // Such requests share one count, so they cannot be used to get round the sign-in limit.
        $this->postJson('/api/v1/auth/login', ['email' => ['b@b.co'], 'password' => 'x'])->assertStatus(429);
    }
}
