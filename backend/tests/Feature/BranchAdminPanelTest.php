<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * A Branch Admin runs their branch from the web admin panel: they issue and
 * control their own branch's POS logins (and nothing else), keep the
 * branch's contact details/hours up to date, and download the POS app.
 */
class BranchAdminPanelTest extends TestCase
{
    use RefreshDatabase;

    private function posPayload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Front Desk Till',
            'email' => 'till@example.com',
            'role' => 'pos_user',
            'password' => 'TillPass123',
            'password_confirmation' => 'TillPass123',
        ], $overrides);
    }

    public function test_branch_admin_creates_a_pos_login_for_their_own_branch(): void
    {
        $this->actingAsBranchAdmin();
        $other = Branch::factory()->create();

        // Even if another branch is asked for, the login lands in their own.
        $this->postJson('/api/v1/users', $this->posPayload(['branch_uuid' => $other->uuid]))
            ->assertStatus(201)
            ->assertJsonPath('data.role', 'pos_user')
            ->assertJsonPath('data.branch.uuid', $this->defaultBranch->uuid);

        $this->postJson('/api/v1/auth/login', ['email' => 'till@example.com', 'password' => 'TillPass123', 'client' => 'pos'])
            ->assertOk();
    }

    public function test_branch_admin_can_only_create_pos_logins(): void
    {
        $this->actingAsBranchAdmin();

        foreach (['branch_admin', 'super_admin'] as $role) {
            $this->postJson('/api/v1/users', $this->posPayload(['role' => $role, 'email' => "{$role}@example.com"]))
                ->assertStatus(422)
                ->assertJsonValidationErrors('role');
        }

        $this->assertSame(0, User::query()->whereIn('email', ['branch_admin@example.com', 'super_admin@example.com'])->count());
    }

    public function test_branch_admin_sees_only_their_own_branchs_pos_logins(): void
    {
        $admin = $this->actingAsBranchAdmin();
        $mine = User::factory()->posUser($this->defaultBranch)->create();
        $theirs = User::factory()->posUser(Branch::factory()->create())->create();
        $colleague = User::factory()->branchAdmin($this->defaultBranch)->create();

        $listed = collect($this->getJson('/api/v1/users')->assertOk()->json('data'))->pluck('uuid');

        $this->assertEquals([$mine->uuid], $listed->all());
        foreach ([$theirs, $colleague, $admin, User::factory()->create()] as $hidden) {
            $this->getJson("/api/v1/users/{$hidden->uuid}")->assertStatus(404);
            $this->deleteJson("/api/v1/users/{$hidden->uuid}")->assertStatus(404);
        }
    }

    public function test_switching_off_a_pos_login_signs_its_till_out_immediately(): void
    {
        $this->actingAsBranchAdmin();
        $till = User::factory()->posUser($this->defaultBranch)->create();
        $till->createToken('pos-device');

        $this->putJson("/api/v1/users/{$till->uuid}", [
            'name' => $till->name, 'email' => $till->email, 'role' => 'pos_user', 'is_active' => false,
        ])->assertOk()->assertJsonPath('data.is_active', false);

        $this->assertSame(0, $till->tokens()->count());
    }

    public function test_branch_admin_resets_a_pos_password_and_the_till_must_sign_in_again(): void
    {
        $this->actingAsBranchAdmin();
        $till = User::factory()->posUser($this->defaultBranch)->create();
        $till->createToken('pos-device');

        $this->postJson("/api/v1/users/{$till->uuid}/reset-password", [
            'password' => 'NewTill1234', 'password_confirmation' => 'NewTill1234',
        ])->assertOk();

        $this->assertSame(0, $till->tokens()->count());
    }

    public function test_super_admin_creates_a_pos_login_for_any_branch(): void
    {
        $this->actingAsSuperAdmin();
        $branch = Branch::factory()->create();

        $this->postJson('/api/v1/users', $this->posPayload())->assertStatus(422)->assertJsonValidationErrors('branch_uuid');
        $this->postJson('/api/v1/users', $this->posPayload(['branch_uuid' => $branch->uuid]))
            ->assertStatus(201)
            ->assertJsonPath('data.branch.uuid', $branch->uuid);
    }

    public function test_deactivating_a_branch_signs_out_its_tills_too(): void
    {
        $this->actingAsSuperAdmin();
        $till = User::factory()->posUser($this->defaultBranch)->create();
        $till->createToken('pos-device');

        $this->patchJson("/api/v1/branches/{$this->defaultBranch->uuid}/status", ['status' => 'inactive'])->assertOk();

        $this->assertSame(0, $till->tokens()->count());
    }

    public function test_branch_admin_updates_their_own_branch_details_only(): void
    {
        $this->actingAsBranchAdmin();
        $name = $this->defaultBranch->name;

        $this->getJson('/api/v1/my-branch')->assertOk()->assertJsonPath('data.uuid', $this->defaultBranch->uuid);

        $this->putJson('/api/v1/my-branch', [
            'phone' => '+92 42 111 222 333',
            'address' => '12 MM Alam Road',
            'city' => 'Lahore',
            'receipt_footer' => 'Thank you!',
            'business_hours' => ['monday' => ['open' => '11:00', 'close' => '21:00', 'closed' => false]],
            'name' => 'Renamed', 'code' => 'XYZ', 'status' => 'inactive',
        ])->assertOk()->assertJsonPath('data.phone', '+92 42 111 222 333');

        $branch = $this->defaultBranch->fresh();
        $this->assertSame('12 MM Alam Road', $branch->address);
        $this->assertSame($name, $branch->name, 'name stays with the Super Admin');
        $this->assertSame('MAIN', $branch->code);
        $this->assertTrue($branch->isActive());
    }

    public function test_only_branch_admins_have_a_my_branch_page(): void
    {
        $this->actingAsSuperAdmin();
        $this->getJson('/api/v1/my-branch')->assertStatus(403);

        $this->actingAsPosUser();
        $this->getJson('/api/v1/my-branch')->assertStatus(403);
    }

    public function test_admins_get_the_pos_app_download_but_a_till_does_not(): void
    {
        config(['pos.app.download_url' => 'https://example.com/downloads/pos-setup.exe', 'pos.app.version' => '1.2.0']);

        $this->actingAsBranchAdmin();
        $this->getJson('/api/v1/pos-app')
            ->assertOk()
            ->assertJsonPath('data.available', true)
            ->assertJsonPath('data.version', '1.2.0')
            ->assertJsonPath('data.download_url', 'https://example.com/downloads/pos-setup.exe');

        $this->actingAsPosUser();
        $this->getJson('/api/v1/pos-app')->assertStatus(403);
    }
}
