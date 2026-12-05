<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Clinic\Patient;
use App\Models\Clinic\PrescriptionItem;
use App\Models\Clinic\Product;
use App\Models\Clinic\Staff;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Medicines from the doctor to the counter: the doctor prescribes from the
 * clinic's pharmacy, the till sees what is due and gives it on a bill, stock
 * and the prescription keep count, and the report adds up the accounts.
 */
class ClinicPharmacyTest extends TestCase
{
    use RefreshDatabase;

    private const string API = '/api/v1/clinic';

    private Patient $patient;

    private Product $cream;

    protected function setUp(): void
    {
        parent::setUp();
        $this->patient = $this->patient('Sarah Khan', '03001234567');
        $this->cream = Product::query()->create([
            'type' => 'pharmacy', 'name' => 'Tretinoin 0.025% cream', 'price' => 1200, 'cost_price' => 800, 'low_stock_threshold' => 2,
            'requires_prescription' => true, 'status' => 'active',
        ]);
        DB::transaction(fn () => $this->cream->move(10, 'restock', null, 'Opening stock'));
    }

    private function patient(string $name, string $phone): Patient
    {
        $patient = Patient::query()->create(Patient::prepare(['name' => $name, 'phone' => $phone], null));
        $patient->afterSave(true, null);

        return $patient->refresh();
    }

    private function as(string $role): User
    {
        $user = $role === 'counter'
            ? User::factory()->posUser($this->defaultBranch)->create(['pos_clinic' => true])
            : User::factory()->create(['role' => UserRole::ClinicStaff->value, 'clinic_role' => $role, 'branch_id' => null]);
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    /** The doctor's consultation, with its medicines. */
    private function prescribe(array $medicines, ?Patient $patient = null): array
    {
        $this->as('doctor');
        $doctor = Staff::query()->create(['name' => 'Dr. Waleed Aslam', 'kind' => 'doctor', 'status' => 'active']);

        return $this->postJson(self::API.'/consultations', [
            'patient_uuid' => ($patient ?? $this->patient)->uuid, 'staff_uuid' => $doctor->uuid, 'consulted_at' => now()->format('Y-m-d H:i'),
            'complaint' => 'Acne on both cheeks', 'diagnosis' => 'Acne vulgaris', 'status' => 'completed', 'medicines' => $medicines,
        ])->assertCreated()->json('data');
    }

    private function bill(array $items, array $over = []): \Illuminate\Testing\TestResponse
    {
        return $this->postJson(self::API.'/invoices', ['idempotency_key' => (string) str()->uuid(), 'patient_uuid' => $this->patient->uuid, 'items' => $items, 'paid_amount' => 0, ...$over]);
    }

    public function test_the_doctor_prescribes_and_the_counter_sees_only_what_to_give(): void
    {
        $saved = $this->prescribe([
            ['product_uuid' => $this->cream->uuid, 'quantity' => 2, 'dosage' => 'A pea-sized amount at night'],
            ['name' => 'Isotretinoin 20 mg (from outside)', 'quantity' => 30, 'dosage' => 'One a day after food'],
        ]);
        $this->assertSame(['Tretinoin 0.025% cream', 'Isotretinoin 20 mg (from outside)'], array_column($saved['medicines'], 'name'));
        $this->assertSame($this->cream->uuid, $saved['medicines'][0]['product']['uuid']);

        $this->as('counter');
        $due = $this->getJson(self::API."/patients/{$this->patient->uuid}/medicines-due")->assertOk()->json('data');

        $this->assertCount(2, $due);
        $cream = collect($due)->firstWhere('name', 'Tretinoin 0.025% cream');
        $this->assertSame([2, 0, 2, 'A pea-sized amount at night', 'Dr. Waleed Aslam', 10], [$cream['quantity'], $cream['dispensed_quantity'], $cream['due'], $cream['dosage'], $cream['doctor'], $cream['product']['stock_quantity']]);
        // One bought elsewhere is listed for the record, but there's nothing to sell.
        $this->assertNull(collect($due)->firstWhere('name', 'Isotretinoin 20 mg (from outside)')['product']);
        // Nothing medical beyond the medicines reaches the counter.
        $this->assertStringNotContainsString('Acne', json_encode($due));
    }

    public function test_the_counter_gives_a_prescribed_medicine_and_everything_keeps_count(): void
    {
        $item = $this->prescribe([['product_uuid' => $this->cream->uuid, 'quantity' => 3, 'dosage' => 'At night']])['medicines'][0];

        $this->as('counter');
        // Against the doctor's prescription, no "I have seen the prescription" is needed.
        $invoice = $this->bill([['kind' => 'product', 'uuid' => $this->cream->uuid, 'quantity' => 2, 'prescription_item_uuid' => $item['uuid']]])->assertCreated()->json('data');

        $this->assertSame('2400.00', $invoice['total']);
        $this->assertSame(8, $this->cream->refresh()->stock_quantity);
        $this->assertSame(2, PrescriptionItem::query()->sole()->dispensed_quantity);
        $this->assertEquals(800, DB::table('clinic_invoice_items')->value('unit_cost'));
        $this->assertSame(1, $this->getJson(self::API."/patients/{$this->patient->uuid}/medicines-due")->json('data.0.due'));
        // The cost isn't on the bill the counter sees.
        $this->assertArrayNotHasKey('unit_cost', $invoice['items'][0]);

        // More than is left on the prescription is refused; the rest is given later.
        $this->bill([['kind' => 'product', 'uuid' => $this->cream->uuid, 'quantity' => 2, 'prescription_item_uuid' => $item['uuid']]])->assertStatus(422)->assertJsonValidationErrors('items.0');
        $this->bill([['kind' => 'product', 'uuid' => $this->cream->uuid, 'quantity' => 1, 'prescription_item_uuid' => $item['uuid']]])->assertCreated();
        $this->assertSame([], $this->getJson(self::API."/patients/{$this->patient->uuid}/medicines-due")->json('data'));

        // Cancelling a bill puts the stock back and makes the medicine due again.
        $this->as('admin');
        $this->postJson(self::API."/invoices/{$invoice['uuid']}/void", ['reason' => 'Patient changed her mind'])->assertOk();
        $this->assertSame(9, $this->cream->refresh()->stock_quantity);
        $this->assertSame(1, PrescriptionItem::query()->sole()->dispensed_quantity);
    }

    public function test_a_prescription_is_given_only_to_its_patient_and_as_its_medicine(): void
    {
        $item = $this->prescribe([['product_uuid' => $this->cream->uuid, 'quantity' => 2]])['medicines'][0];
        $other = Product::query()->create(['type' => 'pharmacy', 'name' => 'Azelaic acid gel', 'price' => 900, 'low_stock_threshold' => 1, 'status' => 'active']);
        DB::transaction(fn () => $other->move(5, 'restock', null));

        $this->as('counter');
        $this->bill([['kind' => 'product', 'uuid' => $other->uuid, 'quantity' => 1, 'prescription_item_uuid' => $item['uuid']]])->assertStatus(422);
        $this->bill([['kind' => 'product', 'uuid' => $this->cream->uuid, 'quantity' => 1, 'prescription_item_uuid' => $item['uuid']]], ['patient_uuid' => $this->patient('Ayesha Ali', '03007654321')->uuid])->assertStatus(422);
        // Without the doctor's prescription, a prescription-only medicine still needs the counter to confirm one.
        $this->bill([['kind' => 'product', 'uuid' => $this->cream->uuid, 'quantity' => 1]])->assertStatus(422)->assertJsonValidationErrors('prescription_confirmed');

        $this->assertSame(10, $this->cream->refresh()->stock_quantity);
        $this->assertSame(0, PrescriptionItem::query()->sole()->dispensed_quantity);
    }

    public function test_what_was_given_stays_on_the_prescription(): void
    {
        $consultation = $this->prescribe([['product_uuid' => $this->cream->uuid, 'quantity' => 3], ['name' => 'Sunscreen SPF 50', 'quantity' => 1]]);
        [$cream, $sunscreen] = $consultation['medicines'];
        $this->as('counter');
        $this->bill([['kind' => 'product', 'uuid' => $this->cream->uuid, 'quantity' => 2, 'prescription_item_uuid' => $cream['uuid']]])->assertCreated();

        $this->as('doctor');
        $base = ['patient_uuid' => $this->patient->uuid, 'consulted_at' => now()->format('Y-m-d H:i'), 'complaint' => 'Acne', 'status' => 'completed'];
        $url = self::API."/consultations/{$consultation['uuid']}";
        $this->putJson($url, [...$base, 'medicines' => [['uuid' => $sunscreen['uuid'], 'name' => 'Sunscreen SPF 50', 'quantity' => 1]]])->assertStatus(422);
        $this->putJson($url, [...$base, 'medicines' => [['uuid' => $cream['uuid'], 'product_uuid' => $this->cream->uuid, 'quantity' => 1], $sunscreen]])->assertStatus(422);

        // The rest may change: the sunscreen is dropped, the cream raised to 4.
        $saved = $this->putJson($url, [...$base, 'medicines' => [['uuid' => $cream['uuid'], 'product_uuid' => $this->cream->uuid, 'quantity' => 4]]])->assertOk()->json('data.medicines');
        $this->assertSame([[4, 2]], array_map(fn ($m) => [$m['quantity'], $m['dispensed_quantity']], $saved));
        // An edit that doesn't send the list leaves it alone.
        $this->putJson($url, [...$base, 'diagnosis' => 'Acne, improving'])->assertOk()->assertJsonCount(1, 'data.medicines');
    }

    public function test_a_restock_records_its_purchase_price_and_the_report_adds_up(): void
    {
        $this->as('pharmacist');
        $this->postJson(self::API."/products/{$this->cream->uuid}/stock", ['type' => 'restock', 'change' => 5, 'unit_cost' => 850])->assertOk();
        $this->assertSame('850.00', $this->cream->refresh()->cost_price);
        $this->assertEquals(850, $this->getJson(self::API."/products/{$this->cream->uuid}/stock")->json('data.0.unit_cost'));

        $item = $this->prescribe([['product_uuid' => $this->cream->uuid, 'quantity' => 3]])['medicines'][0];
        $this->as('counter');
        $this->bill([['kind' => 'product', 'uuid' => $this->cream->uuid, 'quantity' => 3, 'prescription_item_uuid' => $item['uuid']]])->assertCreated();
        // The counter sees stock, not what it cost.
        $this->assertArrayNotHasKey('unit_cost', $this->getJson(self::API."/products/{$this->cream->uuid}/stock")->json('data.0'));

        $this->as('admin');
        $stock = $this->getJson(self::API.'/reports?from='.today()->toDateString().'&to='.today()->toDateString())->assertOk()->json('data.stock');

        // First expiry, first out: the 3 came from the opening batch, bought at 800 each (not the newer 850).
        $this->assertEquals(['sales' => 3600, 'quantity' => 3, 'cost' => 2400, 'margin' => 1200, 'uncosted' => 0], $stock['medicines']);
        $this->assertEquals(['quantity' => 15, 'amount' => 4250, 'invoices' => 0], $stock['purchases']);
        // Each batch at what it cost: 7 left of the opening batch at 800, the 5 bought at 850.
        $this->assertEquals(7 * 800 + 5 * 850, $stock['on_hand']['value_at_cost']);
        $this->assertEquals(12 * 1200, $stock['on_hand']['value_at_price']);
        $this->assertEquals(['medicines' => 1, 'given_in_full' => 1, 'still_due' => 0], $stock['prescriptions']);
        $this->assertSame('Tretinoin 0.025% cream', $stock['top'][0]['name']);
    }

    public function test_a_medicine_close_to_its_expiry_is_flagged(): void
    {
        // Expiry belongs to the batch the stock is in.
        $this->cream->batches()->update(['expires_on' => today()->addDays(20)]);
        $this->as('counter');
        $listed = collect($this->getJson(self::API.'/lookup/products')->assertOk()->json('data'))->firstWhere('uuid', $this->cream->uuid);

        $this->assertTrue($listed['expires_soon']);
        $this->assertFalse($listed['is_expired']);
    }
}
