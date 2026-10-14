<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Branch;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\Service;
use App\Models\Staff;
use App\Models\StaffLeave;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The core multi-branch promise: a Branch Admin only ever sees and touches
 * their own branch's operational data, no matter what they ask for; the
 * Super Admin sees everything, or one branch at a time via X-Branch.
 */
class BranchIsolationTest extends TestCase
{
    use RefreshDatabase;

    private Branch $otherBranch;

    protected function setUp(): void
    {
        parent::setUp();

        $this->otherBranch = Branch::factory()->create(['name' => 'DHA Branch', 'code' => 'DHA']);
    }

    public function test_branch_admin_only_lists_their_own_staff_appointments_invoices_and_expenses(): void
    {
        $mine = Staff::factory()->create(['branch_id' => $this->defaultBranch->id]);
        Staff::factory()->create(['branch_id' => $this->otherBranch->id]);
        Booking::factory()->create(['staff_id' => $mine->id]);
        Booking::factory()->create(['staff_id' => Staff::factory()->create(['branch_id' => $this->otherBranch->id])->id]);
        Invoice::factory()->create(['branch_id' => $this->defaultBranch->id]);
        Invoice::factory()->count(2)->create(['branch_id' => $this->otherBranch->id]);
        Expense::factory()->create(['branch_id' => $this->defaultBranch->id]);
        Expense::factory()->count(3)->create(['branch_id' => $this->otherBranch->id]);

        $this->actingAsBranchAdmin($this->defaultBranch);

        $this->assertSame(1, $this->getJson('/api/v1/staff')->assertOk()->json('meta.total'));
        $this->assertSame(1, $this->getJson('/api/v1/appointments')->assertOk()->json('meta.total'));
        $this->assertSame(1, $this->getJson('/api/v1/invoices')->assertOk()->json('meta.total'));
        $this->assertSame(1, $this->getJson('/api/v1/expenses')->assertOk()->json('meta.total'));
    }

    public function test_branch_admin_gets_404_for_another_branchs_records(): void
    {
        $theirStaff = Staff::factory()->create(['branch_id' => $this->otherBranch->id]);
        $theirInvoice = Invoice::factory()->create(['branch_id' => $this->otherBranch->id]);
        $theirExpense = Expense::factory()->create(['branch_id' => $this->otherBranch->id]);

        $this->actingAsBranchAdmin($this->defaultBranch);

        $this->getJson("/api/v1/staff/{$theirStaff->uuid}")->assertStatus(404);
        $this->putJson("/api/v1/staff/{$theirStaff->uuid}", ['name' => 'Hijacked', 'status' => 'active'])->assertStatus(404);
        $this->deleteJson("/api/v1/staff/{$theirStaff->uuid}")->assertStatus(404);
        $this->getJson("/api/v1/invoices/{$theirInvoice->uuid}")->assertStatus(404);
        $this->deleteJson("/api/v1/expenses/{$theirExpense->uuid}")->assertStatus(404);

        $this->assertSame($theirStaff->name, $theirStaff->fresh()->name);
        $this->assertNotSoftDeleted('expenses', ['id' => $theirExpense->id]);
    }

    public function test_branch_admin_cannot_approve_another_branchs_leave(): void
    {
        $theirStaff = Staff::factory()->create(['branch_id' => $this->otherBranch->id]);
        $leave = StaffLeave::query()->create([
            'staff_id' => $theirStaff->id, 'leave_type' => 'casual', 'start_date' => now()->addDay()->toDateString(),
            'end_date' => now()->addDays(2)->toDateString(), 'status' => 'pending',
        ]);

        $this->actingAsBranchAdmin($this->defaultBranch);

        $this->patchJson("/api/v1/leaves/{$leave->uuid}/status", ['status' => 'approved'])->assertStatus(404);
        $this->assertSame('pending', $leave->fresh()->status->value);
    }

    public function test_records_a_branch_admin_creates_always_land_in_their_own_branch(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);

        // Even when asking for another branch explicitly.
        $this->postJson('/api/v1/staff', ['name' => 'Sana', 'status' => 'active', 'branch_uuid' => $this->otherBranch->uuid])
            ->assertStatus(201)
            ->assertJsonPath('data.branch.uuid', $this->defaultBranch->uuid);

        $this->postJson('/api/v1/expenses', [
            'title' => 'Nail polish restock', 'category' => 'products', 'amount' => 2500, 'date' => now()->toDateString(),
            'branch_uuid' => $this->otherBranch->uuid,
        ])->assertStatus(201)->assertJsonPath('data.branch.uuid', $this->defaultBranch->uuid);

        $this->assertSame(0, Expense::query()->where('branch_id', $this->otherBranch->id)->count());
    }

    public function test_branch_admin_cannot_assign_another_branchs_staff_to_an_appointment(): void
    {
        $theirStaff = Staff::factory()->create(['branch_id' => $this->otherBranch->id]);
        $customer = Customer::factory()->create();
        $service = Service::factory()->create();

        $this->actingAsBranchAdmin($this->defaultBranch);

        $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid,
            'service_uuid' => $service->uuid,
            'staff_uuid' => $theirStaff->uuid,
            'scheduled_at' => now()->addDay()->setTime(12, 0)->toDateTimeString(),
        ])->assertStatus(404);
    }

    public function test_branch_admin_is_kept_out_of_super_admin_surfaces(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);

        $this->getJson('/api/v1/website-settings')->assertStatus(403);
        $this->getJson('/api/v1/hero-slides')->assertStatus(403);
        // The salon menu is the Super Admin's (a branch only sets its own price / hides).
        $salonItem = Service::factory()->create();
        $this->putJson("/api/v1/services/{$salonItem->uuid}", ['name' => 'X', 'category' => $salonItem->category, 'price' => 1, 'status' => 'published'])->assertStatus(403);
        $this->deleteJson("/api/v1/services/{$salonItem->uuid}")->assertStatus(403);
        $this->getJson('/api/v1/services/trashed')->assertStatus(403);
        $this->getJson('/api/v1/customers/export')->assertStatus(403);
        $this->getJson('/api/v1/invoices/trashed')->assertStatus(403);

        // ...but can still read the menu.
        $this->getJson('/api/v1/services')->assertOk();
        $this->getJson('/api/v1/categories')->assertOk();
    }

    public function test_branch_admin_cannot_void_a_sale(): void
    {
        $invoice = Invoice::factory()->create(['branch_id' => $this->defaultBranch->id]);

        $this->actingAsBranchAdmin($this->defaultBranch);

        $this->deleteJson("/api/v1/invoices/{$invoice->uuid}")->assertStatus(403);
        $this->assertNotSoftDeleted('invoices', ['id' => $invoice->id]);
    }

    public function test_an_x_branch_header_from_a_branch_admin_is_ignored(): void
    {
        Expense::factory()->count(2)->create(['branch_id' => $this->otherBranch->id]);
        Expense::factory()->create(['branch_id' => $this->defaultBranch->id]);

        $this->actingAsBranchAdmin($this->defaultBranch);

        $this->withHeader('X-Branch', $this->otherBranch->uuid)
            ->getJson('/api/v1/expenses')
            ->assertOk()
            ->assertJsonPath('meta.total', 1);
    }

    public function test_super_admin_sees_all_branches_or_one_via_the_header(): void
    {
        Expense::factory()->count(2)->create(['branch_id' => $this->otherBranch->id]);
        Expense::factory()->create(['branch_id' => $this->defaultBranch->id]);

        $this->actingAsSuperAdmin();

        $this->getJson('/api/v1/expenses')->assertOk()->assertJsonPath('meta.total', 3);
        $this->withHeader('X-Branch', $this->otherBranch->uuid)->getJson('/api/v1/expenses')->assertOk()->assertJsonPath('meta.total', 2);
        $this->withHeader('X-Branch', 'all')->getJson('/api/v1/expenses')->assertOk()->assertJsonPath('meta.total', 3);
    }

    public function test_super_admin_must_choose_a_branch_once_there_are_several(): void
    {
        $this->actingAsSuperAdmin();
        $payload = ['title' => 'Rent', 'category' => 'rent', 'amount' => 50000, 'date' => now()->toDateString()];

        $this->postJson('/api/v1/expenses', $payload)
            ->assertStatus(422)
            ->assertJsonValidationErrors('branch_uuid');

        $this->postJson('/api/v1/expenses', [...$payload, 'branch_uuid' => $this->otherBranch->uuid])
            ->assertStatus(201)
            ->assertJsonPath('data.branch.uuid', $this->otherBranch->uuid);

        // Focusing a branch via the switcher implies it too.
        $this->withHeader('X-Branch', $this->defaultBranch->uuid)->postJson('/api/v1/expenses', $payload)
            ->assertStatus(201)
            ->assertJsonPath('data.branch.uuid', $this->defaultBranch->uuid);
    }

    public function test_super_admin_cannot_put_a_staff_member_on_another_branchs_appointment(): void
    {
        $this->actingAsSuperAdmin();
        $mine = Staff::factory()->create(['branch_id' => $this->defaultBranch->id]);
        $theirs = Staff::factory()->create(['branch_id' => $this->otherBranch->id]);
        $booking = Booking::factory()->create(['staff_id' => $mine->id]);

        $this->postJson("/api/v1/appointments/{$booking->uuid}/assign-staff", ['staff_uuid' => $theirs->uuid])
            ->assertStatus(422)
            ->assertJsonValidationErrors('staff_uuid');
    }

    public function test_each_branch_numbers_its_own_invoices(): void
    {
        $customer = Customer::factory()->create();
        $payload = fn (Branch $branch) => [
            'branch_uuid' => $branch->uuid,
            'customer_uuid' => $customer->uuid,
            'issue_date' => now()->toDateString(),
            'items' => [['description' => 'Gel Manicure', 'quantity' => 1, 'unit_price' => 2500]],
        ];
        $year = now()->year;

        $this->actingAsSuperAdmin();

        $this->postJson('/api/v1/invoices', $payload($this->defaultBranch))->assertJsonPath('data.invoice_number', "MAIN-{$year}-00001");
        $this->postJson('/api/v1/invoices', $payload($this->otherBranch))->assertJsonPath('data.invoice_number', "DHA-{$year}-00001");
        $this->postJson('/api/v1/invoices', $payload($this->otherBranch))->assertJsonPath('data.invoice_number', "DHA-{$year}-00002");
    }

    public function test_dashboard_stats_are_scoped_to_the_branch(): void
    {
        Staff::factory()->count(2)->create(['branch_id' => $this->defaultBranch->id]);
        Staff::factory()->count(5)->create(['branch_id' => $this->otherBranch->id]);
        $visitor = Customer::factory()->create();
        Customer::factory()->count(3)->create();
        Invoice::factory()->create(['branch_id' => $this->defaultBranch->id, 'customer_id' => $visitor->id]);

        // The salon-wide dashboard is the Super Admin's; focused on one branch
        // it shows just that branch.
        $this->actingAsSuperAdmin();
        $stats = $this->withHeader('X-Branch', $this->defaultBranch->uuid)->getJson('/api/v1/dashboard/stats')->assertOk()->json('data');

        $this->assertSame(2, $stats['staff']);
        // Only customers who actually visited this branch.
        $this->assertSame(1, $stats['customers']);
    }
}
