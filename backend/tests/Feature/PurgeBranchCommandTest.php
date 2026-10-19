<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\Service;
use App\Models\Staff;
use App\Models\StaffWorkingHour;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * `branch:purge` removes a test branch with everything under it — and must
 * never touch another branch's records or the shared customers.
 */
class PurgeBranchCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_dry_run_only_reports(): void
    {
        $test = $this->branchWithData('TST');

        $this->artisan('branch:purge TST')->expectsOutputToContain('Dry run')->assertSuccessful();

        $this->assertNotNull(Branch::query()->find($test->id));
        $this->assertSame(1, Invoice::query()->withoutGlobalScopes()->where('branch_id', $test->id)->count());
    }

    public function test_force_removes_the_branch_and_everything_under_it_but_nothing_else(): void
    {
        $test = $this->branchWithData('TST');
        $keep = $this->defaultBranch;
        $keptInvoice = $this->ringUp($keep);
        $keptStaff = Staff::factory()->create(['branch_id' => $keep->id]);
        $customers = Customer::query()->count();

        $this->artisan('branch:purge TST --force')->assertSuccessful();

        $this->assertNull(Branch::query()->withTrashed()->find($test->id));
        foreach (['invoices', 'payments', 'bookings', 'expenses', 'staff', 'services', 'branch_service_settings', 'users', 'activity_logs'] as $table) {
            $this->assertSame(0, DB::table($table)->where('branch_id', $test->id)->count(), "{$table} left behind");
        }
        $this->assertSame(0, DB::table('personal_access_tokens')->count() - $this->tokensOutside($test), 'its sessions were not revoked');
        $this->assertSame(0, StaffWorkingHour::query()->whereNotIn('staff_id', Staff::query()->withoutGlobalScopes()->pluck('id'))->count());

        // The other branch and the shared customers are untouched.
        $this->assertNotNull(Invoice::query()->withoutGlobalScopes()->where('uuid', $keptInvoice)->first());
        $this->assertNotNull(Staff::query()->withoutGlobalScopes()->find($keptStaff->id));
        $this->assertSame($customers, Customer::query()->count());
    }

    public function test_it_refuses_to_delete_the_last_branch(): void
    {
        $this->artisan("branch:purge {$this->defaultBranch->code} --force")->assertFailed();

        $this->assertNotNull(Branch::query()->find($this->defaultBranch->id));
    }

    /** A branch that's been used: a POS sale, an expense, staff with a schedule, its own menu item, logins with sessions. */
    private function branchWithData(string $code): Branch
    {
        $branch = Branch::factory()->create(['code' => $code]);
        $this->ringUp($branch);

        $staff = Staff::factory()->create(['branch_id' => $branch->id]);
        StaffWorkingHour::create(['staff_id' => $staff->id, 'day_of_week' => 1, 'start_time' => '11:00:00', 'end_time' => '23:00:00', 'is_available' => true]);
        Expense::factory()->create(['branch_id' => $branch->id]);
        Service::factory()->forBranch($branch)->create();

        User::factory()->branchAdmin($branch)->create()->createToken('admin-panel-session');

        return $branch;
    }

    /** Rings a sale up through the real POS checkout; returns the invoice uuid. */
    private function ringUp(Branch $branch): string
    {
        $till = User::factory()->posUser($branch)->create();
        $till->createToken('pos-device');
        Sanctum::actingAs($till, ['*']);
        $service = Service::factory()->create(['price' => 2000, 'discount_price' => null]);

        return $this->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => [$service->uuid], 'payment_method' => 'cash'], $branch))
            ->assertStatus(201)
            ->json('data.invoice.uuid');
    }

    private function tokensOutside(Branch $branch): int
    {
        return DB::table('personal_access_tokens')
            ->whereIn('tokenable_id', User::query()->where(fn ($q) => $q->where('branch_id', '!=', $branch->id)->orWhereNull('branch_id'))->pluck('id'))
            ->count();
    }
}
