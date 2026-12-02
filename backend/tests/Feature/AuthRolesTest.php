<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Who signs in where: the web admin panel is for the Super Admin and Branch
 * Admins; a branch's desktop till takes only POS logins — signed in once,
 * with a token that doesn't expire until the login is changed or revoked.
 */
class AuthRolesTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_signs_in_to_the_admin_panel(): void
    {
        $admin = User::factory()->create();

        $this->postJson('/api/v1/auth/login', ['email' => $admin->email, 'password' => 'password'])
            ->assertOk()
            ->assertJsonPath('data.user.role', 'super_admin');
    }

    public function test_branch_admin_signs_in_to_the_admin_panel_for_their_branch(): void
    {
        $admin = User::factory()->branchAdmin($this->defaultBranch)->create();

        $this->postJson('/api/v1/auth/login', ['email' => $admin->email, 'password' => 'password', 'client' => 'admin'])
            ->assertOk()
            ->assertJsonPath('data.user.role', 'branch_admin')
            ->assertJsonPath('data.user.branch.uuid', $this->defaultBranch->uuid);

        $this->assertSame('admin-panel-session', $admin->tokens()->first()->name);
    }

    public function test_admin_accounts_cannot_sign_in_to_the_till(): void
    {
        foreach ([User::factory()->create(), User::factory()->branchAdmin($this->defaultBranch)->create()] as $admin) {
            $this->postJson('/api/v1/auth/login', ['email' => $admin->email, 'password' => 'password', 'client' => 'pos'])
                ->assertStatus(422)
                ->assertJsonValidationErrors('email');

            $this->assertSame(0, $admin->tokens()->count());
        }
    }

    public function test_pos_login_signs_the_till_in_once_without_expiry(): void
    {
        $till = User::factory()->posUser($this->defaultBranch)->create();

        $response = $this->postJson('/api/v1/auth/login', ['email' => $till->email, 'password' => 'password', 'client' => 'pos'])
            ->assertOk()
            ->assertJsonPath('data.user.role', 'pos_user')
            ->assertJsonPath('data.user.branch.uuid', $this->defaultBranch->uuid)
            ->assertJsonPath('data.expires_at', null);

        $token = $till->tokens()->first();
        $this->assertSame('pos-device', $token->name);
        $this->assertNull($token->expires_at);

        $this->withToken($response->json('data.token'))->getJson('/api/v1/pos/session')
            ->assertOk()
            ->assertJsonPath('data.branch.uuid', $this->defaultBranch->uuid);
    }

    public function test_pos_login_is_turned_away_from_the_admin_panel(): void
    {
        $till = User::factory()->posUser($this->defaultBranch)->create();

        $this->postJson('/api/v1/auth/login', ['email' => $till->email, 'password' => 'password', 'client' => 'admin'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('email');
    }

    public function test_a_till_cannot_reach_admin_panel_areas(): void
    {
        $this->actingAsPosUser();

        $this->getJson('/api/v1/dashboard/stats')->assertStatus(403);
        $this->getJson('/api/v1/finance/stats')->assertStatus(403);
        $this->getJson('/api/v1/users')->assertStatus(403);
        $this->getJson('/api/v1/reports/revenue')->assertStatus(403);
        $this->postJson('/api/v1/staff', ['name' => 'X', 'status' => 'active'])->assertStatus(403);
        $this->getJson('/api/v1/branches')->assertStatus(403);

        // The till sells and runs appointments — money records, the day's
        // figures and the team are the Branch Admin's, on the web.
        $staff = Staff::factory()->create(['branch_id' => $this->defaultBranch->id]);
        $this->getJson('/api/v1/invoices')->assertStatus(403);
        $this->getJson('/api/v1/payments')->assertStatus(403);
        $this->getJson('/api/v1/expenses')->assertStatus(403);
        $this->postJson('/api/v1/expenses', ['title' => 'X', 'category' => 'other', 'amount' => 1, 'date' => '2026-10-07'])->assertStatus(403);
        $this->getJson('/api/v1/pos/summary')->assertStatus(403);
        $this->getJson('/api/v1/pos/team')->assertStatus(403);
        $this->postJson("/api/v1/staff/{$staff->uuid}/attendance", ['date' => '2026-10-07', 'status' => 'present'])->assertStatus(403);

        // ...but everything the till itself needs still works.
        $this->getJson('/api/v1/pos/session')->assertOk();
        $this->getJson('/api/v1/staff')->assertOk();
        $this->getJson('/api/v1/pos/appointments')->assertOk();
        $this->getJson('/api/v1/customers?search=0300')->assertOk();
        // The admin panel's appointment diary is not the till's (PosLeastPrivilegeTest).
        $this->getJson('/api/v1/appointments')->assertStatus(403);
        $this->getJson("/api/v1/public/services?branch={$this->defaultBranch->uuid}")->assertOk();
    }

    public function test_deactivated_accounts_cannot_sign_in(): void
    {
        $admin = User::factory()->inactive()->create();

        $this->postJson('/api/v1/auth/login', ['email' => $admin->email, 'password' => 'password'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('email');
    }

    public function test_a_still_valid_token_stops_working_once_the_account_is_deactivated(): void
    {
        $till = User::factory()->posUser($this->defaultBranch)->create();
        $token = $till->createToken('pos-device')->plainTextToken;
        $till->update(['is_active' => false]);

        $this->withToken($token)->getJson('/api/v1/auth/me')->assertStatus(403);
    }

    public function test_a_till_of_an_inactive_branch_is_refused(): void
    {
        $branch = Branch::factory()->inactive()->create();
        $till = User::factory()->posUser($branch)->create();
        $token = $till->createToken('pos-device')->plainTextToken;

        $this->withToken($token)->getJson('/api/v1/pos/session')->assertStatus(403);
    }

    public function test_refresh_keeps_the_till_signed_in_without_expiry(): void
    {
        $till = User::factory()->posUser($this->defaultBranch)->create();
        $token = $this->postJson('/api/v1/auth/login', [
            'email' => $till->email, 'password' => 'password', 'client' => 'pos',
        ])->json('data.token');

        $this->withToken($token)->postJson('/api/v1/auth/refresh')
            ->assertOk()
            ->assertJsonPath('data.expires_at', null);

        $this->assertSame(['pos-device'], $till->tokens()->pluck('name')->all());
        $this->assertNull($till->tokens()->first()->expires_at);
    }
}
