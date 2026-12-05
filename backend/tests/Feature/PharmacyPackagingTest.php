<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Clinic\Batch;
use App\Models\Clinic\Patient;
use App\Models\Clinic\Product;
use App\Models\Clinic\Staff;
use App\Models\User;
use App\Services\PharmacyReports;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * The pharmacy by its packs: a medicine kept in tablets, bought by the box, sold by the tablet, strip or
 * box, from batches first-expiry-first-out; purchases, returns either way, prices kept on old bills, and
 * the reports. Scenarios S1–S10 are the owner's (QA brief, 5 Dec 2026).
 */
class PharmacyPackagingTest extends TestCase
{
    use RefreshDatabase;

    private const string API = '/api/v1/clinic';

    private array $med;

    private array $supplier;

    protected function setUp(): void
    {
        parent::setUp();
        $this->as('admin');
        $this->supplier = $this->postJson(self::API.'/suppliers', ['name' => 'Medi Traders', 'phone' => '0300 1112223', 'status' => 'active'])->assertCreated()->json('data');
        $this->med = $this->postJson(self::API.'/products', [
            'type' => 'pharmacy', 'name' => 'Paracetamol', 'generic_name' => 'Paracetamol', 'brand' => 'Panadol', 'strength' => '500mg', 'dosage_form' => 'tablet',
            'base_unit' => 'tablet', 'price' => 6, 'cost_price' => 4, 'mrp' => 7, 'low_stock_threshold' => 20, 'status' => 'active', 'requires_prescription' => false,
            'units' => [['name' => 'Strip', 'base_quantity' => 10, 'price' => 60], ['name' => 'Box', 'base_quantity' => 100, 'price' => 500, 'is_purchase_unit' => true]],
        ])->assertCreated()->json('data');
    }

    private function as(string $role): User
    {
        $user = $role === 'counter'
            ? User::factory()->posUser($this->defaultBranch)->create(['pos_clinic' => true])
            : User::factory()->create(['role' => UserRole::ClinicStaff->value, 'clinic_role' => $role, 'branch_id' => null]);
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    private function unit(string $name): string
    {
        return collect($this->med['units'])->firstWhere('name', $name)['uuid'];
    }

    private function stock(): int
    {
        return Product::query()->where('uuid', $this->med['uuid'])->value('stock_quantity');
    }

    /** Receives `$boxes` boxes of 100 at Rs 400 a box into one batch. */
    private function buy(int $boxes, string $batch = 'B1', ?string $expires = null, float $pricePerBox = 400): array
    {
        return $this->postJson(self::API.'/purchases', [
            'supplier_uuid' => $this->supplier['uuid'], 'supplier_invoice_no' => 'MT-'.Str::random(4), 'purchased_on' => today()->toDateString(),
            'items' => [['product_uuid' => $this->med['uuid'], 'unit_uuid' => $this->unit('Box'), 'packages' => $boxes, 'price_per_package' => $pricePerBox, 'batch_number' => $batch, 'expires_on' => $expires ?? today()->addYear()->toDateString()]],
        ])->assertCreated()->json('data');
    }

    /** One bill; each line [pack name or null for a tablet, quantity]. */
    private function sell(array $lines, array $over = []): \Illuminate\Testing\TestResponse
    {
        return $this->postJson(self::API.'/invoices', ['idempotency_key' => (string) Str::uuid(), 'paid_amount' => 0, ...$over,
            'items' => array_map(fn ($l) => ['kind' => 'product', 'uuid' => $this->med['uuid'], 'unit_uuid' => $l[0] ? $this->unit($l[0]) : null, 'quantity' => $l[1]], $lines)]);
    }

    public function test_s1_to_s3_a_tablet_a_strip_or_a_box_each_take_their_tablets(): void
    {
        $this->buy(1);
        $this->sell([[null, 1]])->assertCreated()->assertJsonPath('data.total', '6.00');
        $this->assertSame(99, $this->stock());

        $this->buy(1);
        $this->assertSame(199, $this->stock());
        $this->sell([['Strip', 1]])->assertCreated()->assertJsonPath('data.total', '60.00');
        $this->assertSame(189, $this->stock());
        $this->sell([['Box', 1]])->assertCreated()->assertJsonPath('data.total', '500.00');
        $this->assertSame(89, $this->stock());
    }

    public function test_s4_and_s5_packs_and_tablets_on_one_bill_add_up_in_tablets(): void
    {
        $this->buy(10);
        $this->assertSame(1000, $this->stock());
        $bill = $this->sell([['Strip', 2], [null, 3]])->assertCreated()->json('data');
        $this->assertSame(977, $this->stock());
        $this->assertSame(['20', '3'], array_map(fn ($i) => (string) $i['base_quantity'], $bill['items']));
        $this->assertEquals(2 * 60 + 3 * 6, $bill['total']);

        $this->sell([['Box', 1], ['Strip', 2]])->assertCreated();
        $this->assertSame(977 - 120, $this->stock());
    }

    public function test_s6_more_than_is_in_stock_is_refused_and_nothing_moves(): void
    {
        $this->as('admin');
        $this->postJson(self::API."/products/{$this->med['uuid']}/stock", ['type' => 'opening', 'change' => 15, 'batch_number' => 'OPEN', 'expires_on' => today()->addYear()->toDateString()])->assertOk();
        $this->sell([['Strip', 2]])->assertStatus(422)->assertJsonValidationErrors('items.0');
        $this->assertSame(15, $this->stock());
        $this->assertSame(0, DB::table('clinic_invoices')->count());
    }

    public function test_s7_and_fefo_never_an_expired_batch_and_the_earliest_good_one_first(): void
    {
        $this->buy(1, 'GOOD-LATE', today()->addYear()->toDateString());
        $this->buy(1, 'GOOD-SOON', today()->addMonths(2)->toDateString());
        $this->buy(1, 'OLD', today()->addDays(5)->toDateString());
        Batch::query()->where('batch_number', 'OLD')->update(['expires_on' => today()->subDay()]);

        // 300 on the shelf, 200 sellable: 250 is refused.
        $this->sell([[null, 250]])->assertStatus(422);
        // 130: 100 from the batch expiring soonest, 30 from the next; the expired batch untouched.
        $bill = $this->sell([[null, 130]])->assertCreated()->json('data');
        $this->assertSame([0, 70, 100], [
            Batch::query()->where('batch_number', 'GOOD-SOON')->value('quantity'), Batch::query()->where('batch_number', 'GOOD-LATE')->value('quantity'),
            Batch::query()->where('batch_number', 'OLD')->value('quantity'),
        ]);
        $this->assertSame(2, DB::table('clinic_invoice_item_batches')->count());

        // A write-off of the expired batch, with a reason: only expired stock goes.
        $this->postJson(self::API."/products/{$this->med['uuid']}/stock", ['type' => 'expired', 'change' => -100, 'note' => 'Expired, sent for disposal'])->assertOk();
        $this->assertSame(0, Batch::query()->where('batch_number', 'OLD')->value('quantity'));
        $this->assertSame(70, $this->stock());
        $this->postJson(self::API."/products/{$this->med['uuid']}/stock", ['type' => 'expired', 'change' => -1])->assertStatus(422);
    }

    public function test_s8_a_purchase_of_boxes_becomes_tablets_at_their_cost(): void
    {
        $purchase = $this->buy(5, 'P5', null, 450);
        $this->assertSame(500, $this->stock());
        $this->assertSame(['5', '500', '2250.00'], [(string) $purchase['items'][0]['packages'], (string) $purchase['items'][0]['base_quantity'], $purchase['total']]);
        $this->assertEquals(4.5, Batch::query()->where('batch_number', 'P5')->value('cost_per_base'));
        $this->assertEquals(4.5, Product::query()->where('uuid', $this->med['uuid'])->value('cost_price'));
        $this->assertEquals(2250, $this->getJson(self::API."/suppliers/{$this->supplier['uuid']}")->json('data.balance'));
    }

    public function test_s9_a_returned_strip_goes_back_to_its_batch_only_when_unopened(): void
    {
        $this->buy(1, 'R1');
        $bill = $this->sell([['Strip', 3]], ['paid_amount' => 180, 'method' => 'cash'])->assertCreated()->json('data');
        $this->assertSame(70, $this->stock());
        $line = $bill['items'][0]['id'];

        $this->postJson(self::API."/invoices/{$bill['uuid']}/returns", ['reason' => 'Unopened', 'method' => 'cash', 'items' => [['invoice_item_id' => $line, 'quantity' => 1, 'condition' => 'resalable']]])
            ->assertCreated()->assertJsonPath('data.return.refunded', '60.00');
        $this->assertSame(80, $this->stock());
        $this->assertSame(80, Batch::query()->where('batch_number', 'R1')->value('quantity'));

        // An opened strip is refunded but stays off the shelf.
        $this->postJson(self::API."/invoices/{$bill['uuid']}/returns", ['reason' => 'Opened', 'method' => 'cash', 'items' => [['invoice_item_id' => $line, 'quantity' => 1, 'condition' => 'opened']]])->assertCreated();
        $this->assertSame(80, $this->stock());
        // Only the one strip left on the line can still come back.
        $this->postJson(self::API."/invoices/{$bill['uuid']}/returns", ['reason' => 'Again', 'method' => 'cash', 'items' => [['invoice_item_id' => $line, 'quantity' => 2, 'condition' => 'resalable']]])->assertStatus(422);

        $invoice = $this->getJson(self::API."/invoices/{$bill['uuid']}")->json('data');
        $this->assertSame(['120.00', '60.00', 'paid'], [$invoice['returned_amount'], $invoice['paid_amount'], $invoice['status']]);

        // Cancelling the bill now puts back only the strip still out, and refunds what is left.
        $this->as('admin');
        $this->postJson(self::API."/invoices/{$bill['uuid']}/void", ['reason' => 'Patient returned everything'])->assertOk();
        $this->assertSame(90, $this->stock());
        $this->assertEquals(0, DB::table('clinic_payments')->where('invoice_id', DB::table('clinic_invoices')->where('uuid', $bill['uuid'])->value('id'))->selectRaw("sum(case when kind = 'refund' then -amount else amount end) as n")->value('n'));
    }

    public function test_s10_a_new_price_leaves_old_bills_as_they_were_and_is_on_record(): void
    {
        $this->buy(1);
        $old = $this->sell([['Strip', 1]])->assertCreated()->json('data');
        $this->putJson(self::API."/products/{$this->med['uuid']}", [
            'type' => 'pharmacy', 'name' => 'Paracetamol', 'strength' => '500mg', 'base_unit' => 'tablet', 'price' => 6.5, 'mrp' => 7, 'low_stock_threshold' => 20, 'status' => 'active',
            'units' => [['uuid' => $this->unit('Strip'), 'name' => 'Strip', 'base_quantity' => 10, 'price' => 65], ['uuid' => $this->unit('Box'), 'name' => 'Box', 'base_quantity' => 100, 'price' => 520]],
        ])->assertOk();
        $this->sell([['Strip', 1]])->assertCreated()->assertJsonPath('data.total', '65.00');
        $this->assertSame('60.00', $this->getJson(self::API."/invoices/{$old['uuid']}")->json('data.items.0.unit_price'));
        $this->assertSame(3, DB::table('clinic_product_price_history')->count());
    }

    public function test_a_purchase_return_comes_off_the_batch_and_what_is_owed(): void
    {
        $purchase = $this->buy(2, 'PR1');
        $this->postJson(self::API."/purchases/{$purchase['uuid']}/payments", ['amount' => 300, 'method' => 'bank_transfer'])->assertOk()->assertJsonPath('data.due', 500);
        $back = $this->postJson(self::API."/purchases/{$purchase['uuid']}/returns", ['reason' => 'Damaged in transit', 'items' => [['purchase_item_id' => $purchase['items'][0]['id'], 'base_quantity' => 50]]])->assertOk()->json('data');
        $this->assertEquals(['200.00', 300], [$back['returned_amount'], $back['due']]);
        $this->assertSame(150, $this->stock());
        $this->assertEquals(300, $this->getJson(self::API."/suppliers/{$this->supplier['uuid']}")->json('data.balance'));
        // Over-paying the purchase, and returning more than is left, are refused.
        $this->postJson(self::API."/purchases/{$purchase['uuid']}/payments", ['amount' => 301, 'method' => 'cash'])->assertStatus(422);
        $this->postJson(self::API."/purchases/{$purchase['uuid']}/returns", ['reason' => 'x x', 'items' => [['purchase_item_id' => $purchase['items'][0]['id'], 'base_quantity' => 151]]])->assertStatus(422);
    }

    public function test_a_medicine_is_set_up_with_sound_packs_and_prices_and_never_twice(): void
    {
        $base = ['type' => 'pharmacy', 'name' => 'Cetirizine', 'strength' => '10mg', 'base_unit' => 'tablet', 'price' => 3, 'low_stock_threshold' => 5, 'status' => 'active'];
        $this->postJson(self::API.'/products', [...$base, 'units' => [['name' => 'Strip', 'base_quantity' => 1, 'price' => 3]]])->assertStatus(422)->assertJsonValidationErrors('units.0.base_quantity');
        $this->postJson(self::API.'/products', [...$base, 'units' => [['name' => 'Strip', 'base_quantity' => 10, 'price' => 30], ['name' => 'Pack', 'base_quantity' => 10, 'price' => 30]]])->assertStatus(422);
        $this->postJson(self::API.'/products', [...$base, 'price' => -1])->assertStatus(422);
        $this->postJson(self::API.'/products', [...$base, 'mrp' => 2])->assertStatus(422)->assertJsonValidationErrors('price');
        $this->postJson(self::API.'/products', $base)->assertCreated();
        $this->postJson(self::API.'/products', $base)->assertStatus(422)->assertJsonValidationErrors('name');
        // The same name in another strength is another medicine.
        $this->postJson(self::API.'/products', [...$base, 'strength' => '5mg'])->assertCreated();
    }

    public function test_a_prescription_in_strips_is_given_from_the_till_in_strips(): void
    {
        $this->buy(1);
        $patient = Patient::query()->create(Patient::prepare(['name' => 'Sana Iqbal', 'phone' => '03004445556'], null));
        $patient->afterSave(true, null);
        $this->as('doctor');
        $this->postJson(self::API.'/consultations', [
            'patient_uuid' => $patient->uuid, 'consulted_at' => now()->format('Y-m-d H:i'), 'complaint' => 'Fever', 'status' => 'completed',
            'medicines' => [['product_uuid' => $this->med['uuid'], 'unit_uuid' => $this->unit('Strip'), 'quantity' => 2, 'dosage' => 'One every 8 hours']],
        ])->assertCreated()->assertJsonPath('data.medicines.0.base_quantity', 20);

        $this->as('counter');
        $due = $this->getJson(self::API."/patients/{$patient->uuid}/medicines-due")->json('data.0');
        $this->assertSame([2, 'Strip', 20], [$due['due'], $due['give_unit']['name'], $due['due_base']]);
        $this->postJson(self::API.'/invoices', ['idempotency_key' => (string) Str::uuid(), 'patient_uuid' => $patient->uuid, 'items' => [
            ['kind' => 'product', 'uuid' => $this->med['uuid'], 'unit_uuid' => $due['give_unit']['uuid'], 'quantity' => 2, 'prescription_item_uuid' => $due['uuid']],
        ]])->assertCreated();
        $this->assertSame([], $this->getJson(self::API."/patients/{$patient->uuid}/medicines-due")->json('data'));
        $this->assertSame(80, $this->stock());
    }

    public function test_buying_and_returns_are_the_admins_and_pharmacists(): void
    {
        $purchase = $this->buy(1);
        $bill = $this->sell([['Strip', 1]])->json('data');
        $this->as('counter');
        $this->postJson(self::API.'/purchases', [])->assertForbidden();
        $this->postJson(self::API."/invoices/{$bill['uuid']}/returns", ['reason' => 'x x', 'items' => [['invoice_item_id' => 1, 'quantity' => 1, 'condition' => 'resalable']]])->assertForbidden();
        $this->as('receptionist');
        $this->postJson(self::API."/invoices/{$bill['uuid']}/returns", ['reason' => 'x x', 'items' => [['invoice_item_id' => 1, 'quantity' => 1, 'condition' => 'resalable']]])->assertForbidden();
        $this->as('pharmacist');
        $this->getJson(self::API."/purchases/{$purchase['uuid']}")->assertOk();
    }

    public function test_the_same_purchase_or_bill_sent_twice_is_made_once(): void
    {
        $body = ['idempotency_key' => 'po-twice-0001', 'supplier_uuid' => $this->supplier['uuid'], 'purchased_on' => today()->toDateString(),
            'items' => [['product_uuid' => $this->med['uuid'], 'unit_uuid' => $this->unit('Box'), 'packages' => 1, 'price_per_package' => 400, 'batch_number' => 'X', 'expires_on' => today()->addYear()->toDateString()]]];
        $a = $this->postJson(self::API.'/purchases', $body)->assertCreated()->json('data.uuid');
        $b = $this->postJson(self::API.'/purchases', $body)->assertCreated()->json('data.uuid');
        $this->assertSame($a, $b);
        $this->assertSame(100, $this->stock());
    }

    public function test_every_report_answers_from_the_records(): void
    {
        $this->buy(3, 'A1', today()->addDays(10)->toDateString());
        $bill = $this->sell([['Box', 1], ['Strip', 2]], ['paid_amount' => 620, 'method' => 'cash'])->json('data');
        $this->postJson(self::API."/invoices/{$bill['uuid']}/returns", ['reason' => 'Unopened', 'method' => 'cash', 'items' => [['invoice_item_id' => $bill['items'][1]['id'], 'quantity' => 1, 'condition' => 'resalable']]])->assertCreated();

        foreach (PharmacyReports::TYPES as $type) {
            $this->getJson(self::API."/pharmacy-reports/{$type}")->assertOk()->assertJsonStructure(['data' => ['title', 'columns', 'rows', 'totals']]);
        }
        $stock = collect($this->getJson(self::API.'/pharmacy-reports/stock')->json('data.rows'))->firstWhere('name', 'Paracetamol');
        $this->assertSame([300 - 120 + 10, '1 Box + 9 Strip', 'Expiring soon'], [$stock['stock'], $stock['in_packs'], $stock['status']]);
        $this->assertEquals(190 * 4, $stock['value_at_cost']);
        $profit = collect($this->getJson(self::API.'/pharmacy-reports/profitability')->json('data.rows'))->firstWhere('name', 'Paracetamol');
        // Sold 100 + 20 tablets, one strip back: 110 kept, at Rs 4 each; charged 500 + 120 − 60.
        $this->assertEquals([560, 440, 120], [$profit['net_sales'], $profit['cost'], $profit['profit']]);
        $this->assertEquals(1200, collect($this->getJson(self::API.'/pharmacy-reports/supplier-outstanding')->json('data.rows'))->firstWhere('name', 'Medi Traders')['balance']);
        $this->assertCount(1, $this->getJson(self::API.'/pharmacy-reports/expiring?days=30')->json('data.rows'));
        $this->getJson(self::API.'/pharmacy-reports/nope')->assertNotFound();
    }

    public function test_the_batches_always_add_up_to_the_stock(): void
    {
        $this->buy(2, 'I1');
        $this->sell([['Strip', 3], [null, 7]]);
        $this->postJson(self::API."/products/{$this->med['uuid']}/stock", ['type' => 'damaged', 'change' => -5, 'note' => 'Crushed'])->assertOk();
        $this->postJson(self::API."/products/{$this->med['uuid']}/stock", ['type' => 'adjustment', 'change' => 1, 'unit_uuid' => $this->unit('Strip'), 'note' => 'Count found an extra strip'])->assertOk();
        $product = Product::query()->where('uuid', $this->med['uuid'])->first();
        $this->assertSame(200 - 30 - 7 - 5 + 10, $product->stock_quantity);
        $this->assertSame($product->stock_quantity, (int) Batch::query()->where('product_id', $product->id)->sum('quantity'));
        $this->assertSame($product->stock_quantity, (int) DB::table('clinic_stock_movements')->where('product_id', $product->id)->sum('change'));
        // A count correction or damage needs a reason.
        $this->postJson(self::API."/products/{$this->med['uuid']}/stock", ['type' => 'damaged', 'change' => -1])->assertStatus(422);
    }
}
