<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Booking;
use App\Models\Branch;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\Service;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * A branch runs its own bills end to end from the till: it can void one it
 * issued (reason required), which refunds the payments, cancels the
 * appointments behind it and takes it out of every sales figure — while the
 * invoice itself stays on record for the Super Admin to audit.
 */
class InvoiceVoidTest extends TestCase
{
    use RefreshDatabase;

    private function sell(int ...$prices): TestResponse
    {
        $services = array_map(fn (int $price) => Service::factory()->create(['price' => $price, 'discount_price' => null]), $prices);

        return $this->postJson('/api/v1/pos/checkout', $this->posSale([
            'name' => 'Hira', 'phone' => '+92 300 1234567',
            'service_uuids' => array_map(fn (Service $s) => $s->uuid, $services),
            'payment_method' => 'cash',
        ]))->assertStatus(201);
    }

    public function test_branch_admin_voids_its_own_bill(): void
    {
        $admin = $this->actingAsBranchAdmin($this->defaultBranch);
        $uuid = $this->sell(2500, 3000)->json('data.invoice.uuid');

        $this->postJson("/api/v1/invoices/{$uuid}/void", ['reason' => 'Rang wrong select hua'])
            ->assertOk()
            ->assertJsonPath('data.payment_status', 'cancelled')
            ->assertJsonPath('data.is_voided', true)
            ->assertJsonPath('data.void_reason', 'Rang wrong select hua')
            ->assertJsonPath('data.voided_by', $admin->name)
            ->assertJsonPath('data.paid_amount', 0)
            ->assertJsonPath('data.remaining_amount', 0);

        $invoice = Invoice::query()->firstOrFail();
        $this->assertNull($invoice->deleted_at, 'a void keeps the invoice on record');
        $this->assertSame($admin->id, $invoice->voided_by);
        $this->assertSame(0, Payment::query()->where('status', 'completed')->count());
        $this->assertSame(1, Payment::query()->where('status', 'refunded')->count());
        // Both line bookings of the multi-service sale — not just the first.
        $this->assertSame(2, Booking::query()->where('status', 'cancelled')->count());
        $this->assertSame(0, Booking::query()->where('status', 'completed')->count());
        $this->assertTrue(ActivityLog::query()->where('action', 'invoice.voided')->where('description', 'like', '%Rang wrong select hua%')->exists());
    }

    public function test_a_voided_bill_drops_out_of_the_day_report_but_stays_listed(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $keep = $this->sell(2000)->json('data.invoice.uuid');
        $void = $this->sell(5000)->json('data.invoice.uuid');

        $this->postJson("/api/v1/invoices/{$void}/void", ['reason' => 'Duplicate bill'])->assertOk();

        $this->getJson('/api/v1/pos/summary')
            ->assertOk()
            ->assertJsonPath('data.sales_total', 2000)
            ->assertJsonPath('data.invoice_count', 1)
            ->assertJsonPath('data.collected_total', 2000)
            ->assertJsonPath('data.refunded_total', 5000);

        $listed = collect($this->getJson('/api/v1/invoices')->assertOk()->json('data'))->pluck('payment_status', 'uuid');
        $this->assertSame('paid', $listed[$keep]);
        $this->assertSame('cancelled', $listed[$void]);
    }

    public function test_a_reason_is_required(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $uuid = $this->sell(2000)->json('data.invoice.uuid');

        $this->postJson("/api/v1/invoices/{$uuid}/void", [])->assertStatus(422)->assertJsonValidationErrors('reason');
        $this->assertSame('paid', Invoice::query()->firstOrFail()->payment_status->value);
    }

    public function test_a_bill_can_only_be_voided_once_and_takes_no_more_payments(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $uuid = $this->sell(2000)->json('data.invoice.uuid');

        $this->postJson("/api/v1/invoices/{$uuid}/void", ['reason' => 'Wrong client'])->assertOk();
        $this->postJson("/api/v1/invoices/{$uuid}/void", ['reason' => 'Again'])->assertStatus(422);
        $this->postJson('/api/v1/payments', ['invoice_uuid' => $uuid, 'amount' => 100, 'method' => 'cash'])->assertStatus(422);
    }

    public function test_a_branch_cannot_void_another_branchs_bill(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $uuid = $this->sell(2000)->json('data.invoice.uuid');

        $this->actingAsBranchAdmin(Branch::factory()->create(['code' => 'CITY']));
        $this->postJson("/api/v1/invoices/{$uuid}/void", ['reason' => 'Not mine'])->assertStatus(404);

        $this->assertSame('paid', Invoice::query()->firstOrFail()->payment_status->value);
    }

    public function test_super_admin_can_void_any_branchs_bill(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $uuid = $this->sell(2000)->json('data.invoice.uuid');

        $this->actingAsSuperAdmin();
        $this->postJson("/api/v1/invoices/{$uuid}/void", ['reason' => 'Owner reversal'])
            ->assertOk()
            ->assertJsonPath('data.payment_status', 'cancelled');
    }

    public function test_branch_admin_collects_an_outstanding_balance_and_refunds_a_payment(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $uuid = $this->sell(3000)->json('data.invoice.uuid');
        $payment = Payment::query()->firstOrFail();

        $this->postJson("/api/v1/payments/{$payment->uuid}/refund")->assertOk();
        $this->assertSame('refunded', Invoice::query()->firstOrFail()->payment_status->value);

        $this->postJson('/api/v1/payments', ['invoice_uuid' => $uuid, 'amount' => 1000, 'method' => 'cash'])->assertStatus(201);
        $this->assertSame('partially_paid', Invoice::query()->firstOrFail()->payment_status->value);

        $this->postJson('/api/v1/payments', ['invoice_uuid' => $uuid, 'amount' => 2000, 'method' => 'card'])->assertStatus(201);
        $this->assertSame('paid', Invoice::query()->firstOrFail()->payment_status->value);
    }
}
