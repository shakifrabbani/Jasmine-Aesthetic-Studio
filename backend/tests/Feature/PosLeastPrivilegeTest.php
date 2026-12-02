<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * QA 2026-12-02: a till (POS login) could reach parts of the admin panel's API
 * the POS never uses — editing clients, giving reward points, the appointment
 * diary, and changing the shared POS login's own password. It keeps exactly
 * what the POS app calls.
 */
class PosLeastPrivilegeTest extends TestCase
{
    use RefreshDatabase;

    private const string NOBODY = '00000000-0000-4000-8000-000000000000';

    public function test_a_till_is_refused_what_the_pos_never_uses(): void
    {
        Sanctum::actingAs(User::factory()->posUser($this->defaultBranch)->create(), ['*']);
        $id = self::NOBODY;

        $refused = [
            ['POST', '/api/v1/customers'], ['GET', "/api/v1/customers/{$id}"], ['PUT', "/api/v1/customers/{$id}"],
            ['POST', "/api/v1/customers/{$id}/reward-points"], ['GET', "/api/v1/customers/{$id}/reviews"], ['GET', "/api/v1/customers/{$id}/appointments"],
            ['GET', '/api/v1/appointments'], ['GET', '/api/v1/appointments/calendar'], ['GET', '/api/v1/appointments/available-slots'],
            ['POST', '/api/v1/appointments'], ['GET', "/api/v1/appointments/{$id}"], ['PUT', "/api/v1/appointments/{$id}"], ['DELETE', "/api/v1/appointments/{$id}"],
            ['POST', "/api/v1/appointments/{$id}/reject"], ['POST', "/api/v1/appointments/{$id}/reschedule"],
            ['POST', "/api/v1/appointments/{$id}/assign-staff"], ['POST', "/api/v1/appointments/{$id}/send-reminder"],
            ['GET', '/api/v1/profile'], ['PATCH', '/api/v1/profile'], ['POST', '/api/v1/profile/change-password'],
            ['POST', '/api/v1/coupons/validate'],
        ];
        foreach ($refused as [$method, $url]) {
            $this->json($method, $url, ['points' => 1000, 'reason' => 'x', 'password' => 'NewPass123!', 'password_confirmation' => 'NewPass123!'])
                ->assertStatus(403, "{$method} {$url}");
        }
    }

    public function test_a_till_keeps_what_the_pos_app_calls(): void
    {
        Sanctum::actingAs(User::factory()->posUser($this->defaultBranch)->create(), ['*']);
        $id = self::NOBODY;

        $this->getJson('/api/v1/customers?search=0300&per_page=5')->assertOk();
        $this->getJson('/api/v1/staff?per_page=100')->assertOk();
        // Confirm, cancel and no-show from the till's Appointments screen (404: no such appointment, not refused).
        foreach (['approve', 'cancel', 'no-show'] as $action) {
            $this->postJson("/api/v1/appointments/{$id}/{$action}", ['reason' => 'x'])->assertNotFound();
        }
    }

    public function test_admins_still_have_all_of_it(): void
    {
        $admin = User::factory()->branchAdmin($this->defaultBranch)->create();
        Sanctum::actingAs($admin, ['*']);

        $this->getJson('/api/v1/appointments')->assertOk();
        $this->getJson('/api/v1/appointments/calendar?start=2026-12-01&end=2026-12-07')->assertOk();
        $this->getJson('/api/v1/profile')->assertOk();
        // Allowed through (a validation answer, not a refusal).
        $this->assertNotSame(403, $this->postJson('/api/v1/customers', [])->status());
        $this->assertNotSame(403, $this->postJson('/api/v1/coupons/validate', [])->status());
    }
}
