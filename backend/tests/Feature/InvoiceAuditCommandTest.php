<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Branch;
use App\Models\Coupon;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\Service;
use App\Models\Staff;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * `invoices:audit` is the read-only reconciliation report: clean books pass,
 * every kind of drift is named, and running it never changes a row.
 */
class InvoiceAuditCommandTest extends TestCase
{
    use RefreshDatabase;

    private function sell(int $price, array $payload = []): array
    {
        $service = Service::factory()->create(['price' => $price, 'discount_price' => null]);

        return $this->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => [$service->uuid], 'payment_method' => 'cash', ...$payload]))
            ->assertStatus(201)->json('data.invoice');
    }

    /** @return array<string, int> check label => rows found */
    private function audit(array $options = []): array
    {
        Artisan::call('invoices:audit', ['--json' => true, ...$options]);

        return collect(json_decode(Artisan::output(), true, flags: JSON_THROW_ON_ERROR)['findings'])
            ->pluck('rows', 'check')->all();
    }

    /** Every row of every table the audit reads, to prove it writes nothing. */
    private function snapshot(): string
    {
        return md5((string) json_encode(collect(['invoices', 'invoice_items', 'payments', 'bookings', 'branches', 'customers'])
            ->mapWithKeys(fn (string $table) => [$table => DB::table($table)->orderBy('id')->get()->all()])));
    }

    public function test_books_produced_by_the_real_workflows_reconcile(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);

        // A discounted till sale, a voided sale, an appointment billed from
        // the admin panel and part-paid, and one refunded payment — every
        // state a bill can be in.
        Coupon::factory()->create(['code' => 'AUDIT15', 'discount_type' => 'percentage', 'discount_value' => 15, 'min_amount' => null, 'max_discount' => null]);
        $this->sell(2950, ['coupon_code' => 'AUDIT15']);
        $voided = $this->sell(1800);
        $this->postJson("/api/v1/invoices/{$voided['uuid']}/void", ['reason' => 'Rung up by mistake'])->assertOk();
        $this->sell(900);
        $this->postJson('/api/v1/payments/'.Payment::query()->where('amount', 900)->firstOrFail()->uuid.'/refund')->assertOk();

        $booking = Booking::factory()->create([
            'staff_id' => Staff::factory()->create(['branch_id' => $this->defaultBranch->id])->id,
            'price' => 3000, 'status' => 'approved', 'scheduled_at' => now(),
        ]);
        $this->postJson("/api/v1/appointments/{$booking->uuid}/complete")->assertOk();
        $this->postJson('/api/v1/payments', ['invoice_uuid' => Invoice::query()->where('booking_id', $booking->id)->firstOrFail()->uuid, 'amount' => 1000, 'method' => 'card'])->assertStatus(201);

        $this->assertSame(0, Artisan::call('invoices:audit'));
        $this->assertSame(0, array_sum($this->audit()));
    }

    public function test_it_names_each_kind_of_drift_and_changes_nothing(): void
    {
        $other = Branch::factory()->create(['code' => 'CITY']);
        $this->actingAsBranchAdmin($this->defaultBranch);
        $wrongBranch = $this->sell(1000);
        $wrongPaid = $this->sell(2000);
        $wrongTotals = $this->sell(3000);
        $deleted = $this->sell(4000);
        $staleFlag = $this->sell(5000);
        $id = fn (array $invoice): int => (int) DB::table('invoices')->where('uuid', $invoice['uuid'])->value('id');

        // Corruption no code path can produce any more — written straight to
        // the tables, the way legacy rows or a hand-run query would leave it.
        DB::table('payments')->where('invoice_id', $id($wrongBranch))->update(['branch_id' => $other->id]);
        DB::table('invoices')->where('id', $id($wrongPaid))->update(['paid_amount' => 500]);
        DB::table('invoices')->where('id', $id($wrongTotals))->update(['subtotal' => 2500, 'total' => 9999]);
        DB::table('invoices')->where('id', $id($deleted))->update(['deleted_at' => now()]);
        DB::table('bookings')->where('invoice_id', $id($staleFlag))->update(['payment_status' => 'unpaid']);
        DB::table('bookings')->insert([
            'uuid' => (string) Str::uuid(), 'reference' => 'TNB-UNBILLED', 'branch_id' => $this->defaultBranch->id,
            'customer_id' => DB::table('customers')->value('id'), 'service_id' => DB::table('services')->value('id'),
            'scheduled_at' => now(), 'ends_at' => now()->addHour(), 'status' => 'completed', 'price' => 700,
            'payment_status' => 'unpaid', 'created_at' => now(), 'updated_at' => now(),
        ]);

        $before = $this->snapshot();
        $this->assertSame(1, Artisan::call('invoices:audit'));
        $found = $this->audit();
        $this->assertSame($before, $this->snapshot(), 'invoices:audit must never write');

        $this->assertSame(1, $found['Payments filed under a different branch from their invoice']);
        $this->assertSame(1, $found['Paid amount differs from the sum of completed payments']);
        $this->assertSame(1, $found['Subtotal differs from the sum of the line items']);
        $this->assertSame(1, $found['Total differs from subtotal - discount + tax']);
        $this->assertSame(1, $found['Deleted invoices that still hold completed payments']);
        $this->assertSame(1, $found['Appointments whose paid/unpaid flag disagrees with their invoice']);
        $this->assertSame(1, $found['Completed appointments that were never billed']);
        $this->assertSame(0, $found['Invoices with no branch']);
        $this->assertSame(0, $found['Voided invoices that still hold completed payments']);

        // Scoped to the other branch, none of this branch's rows are reported.
        $this->assertSame(0, array_sum($this->audit(['--branch' => 'CITY'])));
    }

    public function test_it_flags_a_sale_that_looks_rung_up_twice(): void
    {
        $this->actingAsPosUser($this->defaultBranch);
        $service = Service::factory()->create(['price' => 2500, 'discount_price' => null]);
        $payload = $this->posSale(['service_uuids' => [$service->uuid], 'payment_method' => 'cash']);

        // An old till build sends no idempotency key, so a retry is a second bill.
        $this->postJson('/api/v1/pos/checkout', $payload)->assertStatus(201);
        $this->postJson('/api/v1/pos/checkout', $payload)->assertStatus(201);

        $found = $this->audit();
        $this->assertSame(1, $found['Possible duplicate till sales (same branch, customer and total within 120s)']);
    }

    public function test_an_unknown_branch_is_an_error(): void
    {
        $this->assertSame(1, Artisan::call('invoices:audit', ['--branch' => 'NOPE']));
        $this->assertStringContainsString('No branch with code or uuid "NOPE"', Artisan::output());
    }
}
