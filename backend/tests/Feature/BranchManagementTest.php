<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Expense;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BranchManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_cannot_manage_branches(): void
    {
        $this->getJson('/api/v1/branches')->assertStatus(401);
    }

    public function test_branch_admin_cannot_manage_branches(): void
    {
        $this->actingAsBranchAdmin();

        $this->getJson('/api/v1/branches')->assertStatus(403);
        $this->postJson('/api/v1/branches', ['name' => 'X', 'code' => 'X1'])->assertStatus(403);
    }

    public function test_super_admin_can_create_a_branch_with_an_uppercased_code_and_unique_slug(): void
    {
        $this->actingAsSuperAdmin();

        $response = $this->postJson('/api/v1/branches', [
            'name' => 'Gulberg Branch',
            'code' => 'gul',
            'city' => 'Lahore',
            'phone' => '+92 300 0000000',
            'business_hours' => [
                'monday' => ['open' => '11:00', 'close' => '21:00', 'closed' => false],
                'sunday' => ['closed' => true],
            ],
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.code', 'GUL')
            ->assertJsonPath('data.slug', 'gulberg-branch')
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.uses_default_hours', false);

        // Same name again gets a distinct slug.
        $this->postJson('/api/v1/branches', ['name' => 'Gulberg Branch', 'code' => 'GUL2'])
            ->assertStatus(201)
            ->assertJsonPath('data.slug', 'gulberg-branch-2');
    }

    public function test_branch_code_must_be_unique_even_against_deleted_branches(): void
    {
        $this->actingAsSuperAdmin();
        $retired = Branch::factory()->create(['code' => 'OLD']);
        $retired->delete();

        $this->postJson('/api/v1/branches', ['name' => 'New', 'code' => 'old'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('code');
    }

    public function test_branch_code_rejects_symbols(): void
    {
        $this->actingAsSuperAdmin();

        $this->postJson('/api/v1/branches', ['name' => 'New', 'code' => 'G-1'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('code');
    }

    public function test_business_hours_need_times_unless_closed(): void
    {
        $this->actingAsSuperAdmin();

        $this->postJson('/api/v1/branches', [
            'name' => 'New', 'code' => 'NEW',
            'business_hours' => ['monday' => ['open' => '20:00', 'close' => '10:00']],
        ])->assertStatus(422)->assertJsonValidationErrors('business_hours.monday.close');

        $this->postJson('/api/v1/branches', [
            'name' => 'New', 'code' => 'NEW',
            'business_hours' => ['monday' => ['closed' => false]],
        ])->assertStatus(422)->assertJsonValidationErrors('business_hours.monday.open');
    }

    public function test_branch_code_cannot_be_changed_after_creation(): void
    {
        $this->actingAsSuperAdmin();
        $branch = Branch::factory()->create(['code' => 'DHA']);

        $this->putJson("/api/v1/branches/{$branch->uuid}", ['name' => 'DHA Phase 6', 'code' => 'ZZZ'])
            ->assertOk()
            ->assertJsonPath('data.name', 'DHA Phase 6')
            ->assertJsonPath('data.code', 'DHA');
    }

    public function test_deactivating_a_branch_signs_its_admins_out_and_blocks_them(): void
    {
        $branch = Branch::factory()->create();
        $branchAdmin = User::factory()->branchAdmin($branch)->create();
        $token = $branchAdmin->createToken('pos-session')->plainTextToken;

        $this->actingAsSuperAdmin();
        $this->patchJson("/api/v1/branches/{$branch->uuid}/status", ['status' => 'inactive'])
            ->assertOk()
            ->assertJsonPath('data.status', 'inactive');

        $this->assertSame(0, $branchAdmin->tokens()->count());

        $this->postJson('/api/v1/auth/login', [
            'email' => $branchAdmin->email, 'password' => 'password', 'client' => 'pos',
        ])->assertStatus(422)->assertJsonValidationErrors('email');

        $this->assertNotEmpty($token);
    }

    public function test_a_branch_with_history_cannot_be_deleted_only_deactivated(): void
    {
        $this->actingAsSuperAdmin();
        $branch = Branch::factory()->create();
        Expense::factory()->create(['branch_id' => $branch->id]);

        $this->deleteJson("/api/v1/branches/{$branch->uuid}")
            ->assertStatus(422)
            ->assertJsonValidationErrors('branch');

        $this->assertNotSoftDeleted('branches', ['id' => $branch->id]);
    }

    public function test_an_empty_branch_can_be_deleted(): void
    {
        $this->actingAsSuperAdmin();
        $branch = Branch::factory()->create();

        $this->deleteJson("/api/v1/branches/{$branch->uuid}")->assertOk();

        $this->assertSoftDeleted('branches', ['id' => $branch->id]);
    }

    public function test_branch_list_counts_are_not_affected_by_the_focused_branch(): void
    {
        $this->actingAsSuperAdmin();
        $other = Branch::factory()->create();
        Staff::factory()->count(2)->create(['branch_id' => $other->id]);

        // Focused on the default branch, the other branch's staff still count.
        $response = $this->withHeader('X-Branch', $this->defaultBranch->uuid)->getJson('/api/v1/branches?per_page=50');

        $row = collect($response->json('data'))->firstWhere('uuid', $other->uuid);
        $this->assertSame(2, $row['staff_count']);
    }

    public function test_overview_reports_each_branch_separately(): void
    {
        // Mid-month: on its last day SQLite, which keeps a date as text with a time, reads it as past the month's end (MySQL does not).
        $this->travelTo(now()->startOfMonth()->addDays(9)->setTime(12, 0));
        $this->actingAsSuperAdmin();
        $other = Branch::factory()->create();
        Expense::factory()->create(['branch_id' => $other->id, 'amount' => 700, 'date' => now()->toDateString()]);
        Expense::factory()->create(['branch_id' => $this->defaultBranch->id, 'amount' => 100, 'date' => now()->toDateString()]);

        $rows = collect($this->getJson('/api/v1/branches/overview')->assertOk()->json('data'))->keyBy('branch.uuid');

        $this->assertEquals(700, $rows[$other->uuid]['month_expenses']);
        $this->assertEquals(100, $rows[$this->defaultBranch->uuid]['month_expenses']);
    }
}
