<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UserManagementTest extends TestCase
{
    use RefreshDatabase;

    private function payload(array $overrides = []): array
    {
        return [
            'name' => 'Ayesha Khan',
            'email' => 'ayesha@example.com',
            'phone' => '+92 300 1112222',
            'role' => 'branch_admin',
            'branch_uuid' => $this->defaultBranch->uuid,
            'password' => 'Secret123',
            'password_confirmation' => 'Secret123',
            ...$overrides,
        ];
    }

    public function test_a_till_cannot_manage_accounts(): void
    {
        $this->actingAsPosUser();

        $this->getJson('/api/v1/users')->assertStatus(403);
        $this->postJson('/api/v1/users', $this->payload())->assertStatus(403);
    }

    public function test_super_admin_can_create_a_branch_admin_for_a_branch(): void
    {
        $this->actingAsSuperAdmin();

        $this->postJson('/api/v1/users', $this->payload())
            ->assertStatus(201)
            ->assertJsonPath('data.role', 'branch_admin')
            ->assertJsonPath('data.branch.uuid', $this->defaultBranch->uuid)
            ->assertJsonMissingPath('data.password');

        $user = User::query()->where('email', 'ayesha@example.com')->firstOrFail();
        $this->assertTrue($user->isBranchAdmin());
        $this->assertSame($this->defaultBranch->id, $user->branch_id);
    }

    public function test_a_branch_admin_must_have_a_branch(): void
    {
        $this->actingAsSuperAdmin();

        $this->postJson('/api/v1/users', $this->payload(['branch_uuid' => null]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('branch_uuid');
    }

    public function test_a_super_admin_account_never_keeps_a_branch(): void
    {
        $this->actingAsSuperAdmin();

        $this->postJson('/api/v1/users', $this->payload(['role' => 'super_admin']))
            ->assertStatus(201)
            ->assertJsonPath('data.branch', null);
    }

    public function test_moving_or_deactivating_an_admin_signs_them_out(): void
    {
        $this->actingAsSuperAdmin();
        $admin = User::factory()->branchAdmin($this->defaultBranch)->create();
        $admin->createToken('pos-session');
        $other = Branch::factory()->create();

        $this->putJson("/api/v1/users/{$admin->uuid}", [
            'name' => $admin->name, 'email' => $admin->email, 'role' => 'branch_admin', 'branch_uuid' => $other->uuid,
        ])->assertOk()->assertJsonPath('data.branch.uuid', $other->uuid);

        $this->assertSame(0, $admin->tokens()->count());
    }

    public function test_super_admin_cannot_deactivate_or_demote_themselves(): void
    {
        $me = $this->actingAsSuperAdmin();

        $this->putJson("/api/v1/users/{$me->uuid}", [
            'name' => $me->name, 'email' => $me->email, 'role' => 'super_admin', 'is_active' => false,
        ])->assertStatus(422)->assertJsonValidationErrors('user');

        $this->deleteJson("/api/v1/users/{$me->uuid}")->assertStatus(422);
    }

    public function test_super_admin_can_demote_another_super_admin_to_a_branch_admin(): void
    {
        $me = $this->actingAsSuperAdmin();
        $other = User::factory()->create();

        $this->putJson("/api/v1/users/{$other->uuid}", [
            'name' => $other->name, 'email' => $other->email, 'role' => 'branch_admin', 'branch_uuid' => $this->defaultBranch->uuid,
        ])->assertOk()->assertJsonPath('data.role', 'branch_admin');

        // The acting Super Admin always remains, so the "at least one active
        // Super Admin" guard can't be tripped through the API by anyone else.
        $this->assertSame(1, User::query()->where('role', 'super_admin')->count());
        $this->assertTrue($me->fresh()->isSuperAdmin());
    }

    public function test_super_admin_can_reset_a_branch_admins_password(): void
    {
        $this->actingAsSuperAdmin();
        $admin = User::factory()->branchAdmin($this->defaultBranch)->create();
        $admin->createToken('pos-session');

        $this->postJson("/api/v1/users/{$admin->uuid}/reset-password", [
            'password' => 'NewSecret123', 'password_confirmation' => 'NewSecret123',
        ])->assertOk();

        $this->assertSame(0, $admin->tokens()->count());
        $this->postJson('/api/v1/auth/login', ['email' => $admin->email, 'password' => 'NewSecret123', 'client' => 'admin'])
            ->assertOk();
    }

    public function test_role_filter_takes_a_list(): void
    {
        $this->actingAsSuperAdmin();
        User::factory()->branchAdmin($this->defaultBranch)->create();
        User::factory()->posUser($this->defaultBranch)->create();

        $roles = collect($this->getJson('/api/v1/users?filter[role]=super_admin,branch_admin')->assertOk()->json('data'))->pluck('role')->unique()->sort()->values()->all();
        $this->assertSame(['branch_admin', 'super_admin'], $roles);

        $this->assertCount(1, $this->getJson('/api/v1/users?filter[role]=pos_user')->json('data'));
    }

    public function test_users_can_be_filtered_by_branch(): void
    {
        $this->actingAsSuperAdmin();
        $other = Branch::factory()->create();
        User::factory()->branchAdmin($this->defaultBranch)->create();
        User::factory()->branchAdmin($other)->create();

        $response = $this->getJson("/api/v1/users?filter[branch]={$other->uuid}")->assertOk();

        $this->assertCount(1, $response->json('data'));
        $this->assertSame($other->uuid, $response->json('data.0.branch.uuid'));
    }
}
