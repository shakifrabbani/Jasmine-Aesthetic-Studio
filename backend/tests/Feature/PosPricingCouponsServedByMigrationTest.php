<?php

declare(strict_types=1);

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * The 2026_10_18_100000_pos_pricing_coupons_and_served_by migration on data
 * shaped like the bills issued before it, run by the migrator exactly as
 * `php artisan migrate` runs it. Not under RefreshDatabase: inside its
 * transaction SQLite can't switch foreign keys off for the table rebuild
 * that adding a foreign-key column takes, and the rebuild of `invoices`
 * would cascade into every table pointing at it — an artefact of the test
 * wrapper, never of a real migrate. The in-memory schema is built fresh here
 * and discarded after.
 */
class PosPricingCouponsServedByMigrationTest extends TestCase
{
    private function row(string $table, array $values): int
    {
        return DB::table($table)->insertGetId(['uuid' => (string) Str::uuid(), 'created_at' => now(), 'updated_at' => now(), ...$values]);
    }

    /** Steps back to just before this migration: it and every one after it. */
    private function stepsBeforeIt(): int
    {
        return count(array_filter(glob(database_path('migrations/*.php')), fn ($f) => basename($f) >= '2026_10_18_100000_pos_pricing_coupons_and_served_by.php'));
    }

    public function test_older_bills_keep_everything_name_who_served_and_customers_get_their_phone_key(): void
    {
        // Through the migrator, as on a server: its transaction setting applies.
        $this->artisan('migrate:fresh');
        $this->artisan('migrate:rollback', ['--step' => $this->stepsBeforeIt()])->assertSuccessful();
        $this->assertFalse(Schema::hasColumn('invoices', 'staff_name'));

        $branch = $this->row('branches', ['name' => 'Main Branch', 'code' => 'MAIN', 'slug' => 'main', 'status' => 'active']);
        $customer = fn (string $name, string $phone, bool $deleted = false) => $this->row('customers', [
            'name' => $name, 'phone' => $phone, 'status' => 'active', 'membership_tier' => 'none', 'reward_points' => 0,
            'deleted_at' => $deleted ? now() : null,
        ]);
        $ayesha = $customer('Ayesha', '0300-1234567');
        $ayeshaAgain = $customer('Ayesha (dup)', '+92 300 1234567');
        $gone = $customer('Old', '03219999999', deleted: true);
        $walkIn = $customer('Walk-in Customer', '0000000000');

        $staff = fn (string $name) => $this->row('staff', ['branch_id' => $branch, 'name' => $name, 'status' => 'active']);
        $sana = $staff('Sana');
        $hira = $staff('Hira');
        $service = $this->row('services', ['name' => 'Gel', 'slug' => 'gel', 'category' => 'Gel', 'price' => 1000, 'status' => 'published']);

        $invoice = fn (string $number, ?int $bookingId = null) => $this->row('invoices', [
            'branch_id' => $branch, 'invoice_number' => $number, 'customer_id' => $ayesha, 'booking_id' => $bookingId,
            'source' => 'kiosk', 'issue_date' => now()->toDateString(), 'subtotal' => 1000, 'discount_amount' => 0,
            'tax_amount' => 0, 'total' => 1000, 'paid_amount' => 1000, 'payment_status' => 'paid',
        ]);
        $booking = fn (?int $staffId, ?int $invoiceId = null) => $this->row('bookings', [
            'branch_id' => $branch, 'customer_id' => $ayesha, 'staff_id' => $staffId, 'service_id' => $service,
            'reference' => 'BK-'.Str::random(6), 'scheduled_at' => now(), 'ends_at' => now()->addHour(), 'status' => 'completed',
            'price' => 1000, 'payment_status' => 'paid', 'invoice_id' => $invoiceId,
        ]);

        // An appointment bill (its own booking), a till bill (its bookings point at it), one with nobody recorded.
        $appointmentBill = $invoice('MAIN-1', $booking($hira));
        $tillBill = $invoice('MAIN-2');
        $booking(null, $tillBill);
        $booking($sana, $tillBill);
        $nobodyBill = $invoice('MAIN-3');
        foreach ([$appointmentBill, $tillBill, $nobodyBill] as $bill) {
            DB::table('invoice_items')->insert(['invoice_id' => $bill, 'service_id' => $service, 'description' => 'Gel', 'quantity' => 1, 'unit_price' => 1000, 'amount' => 1000, 'created_at' => now(), 'updated_at' => now()]);
            $this->row('payments', ['branch_id' => $branch, 'invoice_id' => $bill, 'customer_id' => $ayesha, 'amount' => 1000, 'method' => 'cash', 'paid_at' => now(), 'status' => 'completed']);
        }

        $snapshot = fn () => [
            DB::table('invoices')->orderBy('id')->get(['id', 'customer_id', 'booking_id', 'subtotal', 'discount_amount', 'total', 'paid_amount', 'payment_status'])->toArray(),
            DB::table('invoice_items')->orderBy('id')->get(['invoice_id', 'unit_price', 'amount'])->toArray(),
            DB::table('payments')->orderBy('id')->get(['invoice_id', 'amount', 'status'])->toArray(),
            DB::table('bookings')->orderBy('id')->get(['id', 'invoice_id', 'staff_id', 'price'])->toArray(),
        ];
        $before = $snapshot();

        $this->artisan('migrate')->assertSuccessful();

        $this->assertEquals($before, $snapshot(), 'no bill, line, payment or booking link is changed or lost');

        $served = DB::table('invoices')->pluck('staff_name', 'id');
        $this->assertSame('Hira', $served[$appointmentBill]);
        $this->assertSame('Sana', $served[$tillBill]);
        $this->assertNull($served[$nobodyBill]);
        $this->assertEquals($sana, DB::table('invoices')->where('id', $tillBill)->value('staff_id'));

        $keys = DB::table('customers')->pluck('phone_normalized', 'id');
        $this->assertSame('03001234567', $keys[$ayesha]);
        $this->assertNull($keys[$ayeshaAgain], 'a later duplicate keeps its row, unkeyed, to merge by hand');
        $this->assertNull($keys[$gone]);
        $this->assertSame('0000000000', $keys[$walkIn]);
        $this->assertSame('+92 300 1234567', DB::table('customers')->where('id', $ayeshaAgain)->value('phone'), 'phones are not rewritten');

        foreach (['pos_price_editable' => 'categories', 'list_price' => 'invoice_items', 'name' => 'coupons', 'coupon_code' => 'invoices', 'status' => 'coupon_redemptions'] as $column => $table) {
            $this->assertTrue(Schema::hasColumn($table, $column), "{$table}.{$column}");
        }
        $this->assertTrue(Schema::hasTable('coupon_branch'));

        // And back down again without touching the bills either.
        $this->artisan('migrate:rollback', ['--step' => $this->stepsBeforeIt()])->assertSuccessful();
        $this->assertEquals($before, $snapshot());
        $this->assertFalse(Schema::hasColumn('invoices', 'staff_name'));
    }
}
