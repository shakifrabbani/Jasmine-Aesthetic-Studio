<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\Service;
use App\Models\Staff;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SalonAdminOverviewTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_dashboard_counts_received_pos_payments_including_sales_without_bookings(): void
    {
        $city = Branch::factory()->create(['name' => 'City Branch']);
        $service = Service::factory()->create(['price' => 1250, 'discount_price' => null]);
        $stylist = Staff::factory()->create(['branch_id' => $this->defaultBranch->id, 'status' => 'active']);
        Staff::factory()->create(['branch_id' => $city->id, 'status' => 'inactive']);
        $this->actingAsPosUser($this->defaultBranch);
        $mainSale = $this->postJson('/api/v1/pos/checkout', $this->posSale([
            'service_uuids' => [$service->uuid],
            'staff_uuid' => $stylist->uuid,
            'payment_method' => 'cash',
        ]))->assertCreated()->json('data.invoice');
        $invoice = Invoice::query()->where('uuid', $mainSale['uuid'])->firstOrFail();
        // A bill with no bookings behind it (raised in the admin panel), paid by card at City.
        $cityBill = Invoice::factory()->create(['branch_id' => $city->id, 'customer_id' => $invoice->customer_id, 'total' => 2000, 'paid_amount' => 2000, 'payment_status' => 'paid']);
        Payment::factory()->create(['invoice_id' => $cityBill->id, 'customer_id' => $invoice->customer_id, 'amount' => 2000, 'method' => 'card']);
        Payment::factory()->create(['invoice_id' => $invoice->id, 'customer_id' => $invoice->customer_id, 'amount' => 700, 'status' => 'refunded']);
        Invoice::factory()->create(['branch_id' => $city->id, 'customer_id' => $invoice->customer_id, 'total' => 9999, 'payment_status' => 'unpaid']);

        $this->actingAsSuperAdmin();
        $this->withHeader('X-Branch', 'all')->getJson('/api/v1/dashboard/stats')->assertOk()
            ->assertJsonPath('data.total_revenue', 3250)->assertJsonPath('data.today_revenue', 3250)
            ->assertJsonPath('data.month_revenue', 3250)->assertJsonPath('data.year_revenue', 3250)
            ->assertJsonPath('data.bookings', 1)->assertJsonPath('data.staff', 2)->assertJsonPath('data.active_staff', 1);
        $chart = $this->getJson('/api/v1/dashboard/revenue?months=1')->assertOk();
        $chart->assertJsonPath('data.0.revenue', 3250)->assertJsonPath('data.0.bookings', 1);
        $methods = $this->getJson('/api/v1/dashboard/payment-methods')->assertOk()->json('data');
        $this->assertEquals(3250, array_sum(array_column($methods, 'amount')));
        $this->getJson('/api/v1/dashboard/recent-customers')->assertOk()->assertJsonPath('data.0.total_spent', 3250);
        $this->getJson('/api/v1/dashboard/recent-bookings')->assertOk()->assertJsonPath('data.0.branch.uuid', $this->defaultBranch->uuid);
        $this->withHeader('X-Branch', $city->uuid)->getJson('/api/v1/dashboard/stats')->assertOk()
            ->assertJsonPath('data.total_revenue', 2000)->assertJsonPath('data.staff', 1);
    }

    public function test_owner_lists_every_staff_member_and_every_branch_with_full_details(): void
    {
        $city = Branch::factory()->create(['name' => 'City Branch']);
        $main = Staff::factory()->create(['branch_id' => $this->defaultBranch->id, 'specialization' => 'Custom Nail Art', 'salary' => 45000]);
        $other = Staff::factory()->create(['branch_id' => $city->id, 'status' => 'inactive']);
        $this->actingAsSuperAdmin();
        $rows = $this->withHeader('X-Branch', 'all')->getJson('/api/v1/staff')->assertOk()->assertJsonPath('meta.total', 2)->json('data');
        $this->assertEqualsCanonicalizing([$main->uuid, $other->uuid], array_column($rows, 'uuid'));
        $this->getJson('/api/v1/staff/'.$main->uuid)->assertOk()->assertJsonPath('data.specialization', 'Custom Nail Art')
            ->assertJsonPath('data.salary', 45000)->assertJsonPath('data.branch.uuid', $this->defaultBranch->uuid);
        $branches = $this->withHeader('X-Branch', $city->uuid)->getJson('/api/v1/branches/options')->assertOk()->json('data');
        $this->assertEqualsCanonicalizing([$this->defaultBranch->uuid, $city->uuid], array_column($branches, 'uuid'));
        $this->getJson('/api/v1/branches/'.$this->defaultBranch->uuid)->assertOk()->assertJsonPath('data.staff_count', 1);
        $this->actingAsBranchAdmin($city);
        $this->getJson('/api/v1/staff')->assertOk()->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.uuid', $other->uuid);
        $this->getJson('/api/v1/staff/'.$main->uuid)->assertNotFound();
    }

    public function test_custom_specialization_is_saved_without_a_designation(): void
    {
        $this->actingAsBranchAdmin();
        $staff = $this->postJson('/api/v1/staff', ['name' => 'New Artist', 'status' => 'active', 'specialization' => 'Japanese 3D Nail Art'])
            ->assertCreated()->assertJsonPath('data.specialization', 'Japanese 3D Nail Art')->json('data');
        $this->putJson('/api/v1/staff/'.$staff['uuid'], ['name' => 'New Artist', 'status' => 'active', 'specialization' => 'Custom Bridal Art'])
            ->assertOk()->assertJsonPath('data.specialization', 'Custom Bridal Art');
    }

    public function test_customer_dob_is_not_collected_or_returned_and_existing_history_is_preserved(): void
    {
        $this->actingAsSuperAdmin();
        $this->postJson('/api/v1/customers', ['name' => 'New Client', 'phone' => '03001234567', 'membership_tier' => 'none'])
            ->assertCreated()->assertJsonMissingPath('data.date_of_birth');
        $customer = Customer::factory()->create(['date_of_birth' => '1990-01-01']);
        $this->putJson('/api/v1/customers/'.$customer->uuid, ['name' => 'Updated Client', 'phone' => $customer->phone, 'membership_tier' => 'none'])
            ->assertOk()->assertJsonMissingPath('data.date_of_birth');
        $this->assertSame('1990-01-01', $customer->fresh()->date_of_birth->toDateString());
    }

    public function test_latest_pos_invoices_are_scoped_to_branch_and_owner_can_see_both(): void
    {
        $city = Branch::factory()->create();
        $old = Invoice::factory()->create(['branch_id' => $this->defaultBranch->id, 'source' => 'kiosk', 'created_at' => now()->subMinutes(2)]);
        $latest = Invoice::factory()->create(['branch_id' => $this->defaultBranch->id, 'source' => 'kiosk', 'created_at' => now()->subMinute()]);
        Invoice::factory()->create(['branch_id' => $this->defaultBranch->id, 'source' => 'admin']);
        $other = Invoice::factory()->create(['branch_id' => $city->id, 'source' => 'kiosk']);
        $url = '/api/v1/invoices?filter[source]=kiosk&sort_by=created_at&sort_dir=desc';
        $this->actingAsBranchAdmin();
        $rows = $this->getJson($url)->assertOk()->assertJsonPath('meta.total', 2)->json('data');
        $this->assertSame([$latest->uuid, $old->uuid], array_column($rows, 'uuid'));
        $this->getJson('/api/v1/invoices/'.$other->uuid)->assertNotFound();
        $this->actingAsSuperAdmin();
        $this->withHeader('X-Branch', 'all')->getJson($url)->assertOk()->assertJsonPath('meta.total', 3);
    }
}
