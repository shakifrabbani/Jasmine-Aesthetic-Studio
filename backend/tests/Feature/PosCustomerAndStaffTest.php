<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Branch;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Service;
use App\Models\Staff;
use App\Repositories\Interfaces\CustomerRepositoryInterface;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * Every bill names its client and who served them: the client is saved to
 * (or found in) Customers by phone number, and the bill — and every
 * reprint of it — prints the stylist's real name.
 */
class PosCustomerAndStaffTest extends TestCase
{
    use RefreshDatabase;

    private Service $service;

    private Staff $sana;

    protected function setUp(): void
    {
        parent::setUp();

        $this->service = Service::factory()->create(['name' => 'Gel Manicure', 'price' => 3000, 'discount_price' => null]);
        $this->sana = Staff::factory()->create(['branch_id' => $this->defaultBranch->id, 'name' => 'Sana Iqbal']);
    }

    private function sale(array $payload = []): array
    {
        return [
            'name' => 'Ayesha Khan', 'phone' => '0300-1234567', 'staff_uuid' => $this->sana->uuid,
            'service_uuids' => [$this->service->uuid], 'payment_method' => 'cash',
            'idempotency_key' => (string) Str::uuid(),
            ...$payload,
        ];
    }

    // ---- Required fields -------------------------------------------------

    public function test_name_phone_and_served_by_are_each_required(): void
    {
        $this->actingAsPosUser();

        foreach (['name', 'phone', 'staff_uuid'] as $field) {
            $payload = $this->sale();
            unset($payload[$field]);
            $this->postJson('/api/v1/pos/checkout', $payload)->assertStatus(422)->assertJsonValidationErrors($field);
            $this->postJson('/api/v1/pos/checkout', [...$this->sale(), $field => ''])->assertStatus(422)->assertJsonValidationErrors($field);
        }

        // Whitespace is not a name.
        $this->postJson('/api/v1/pos/checkout', $this->sale(['name' => '   ']))
            ->assertStatus(422)->assertJsonValidationErrors(['name' => "Enter the client's name."]);

        $this->assertSame(0, Invoice::query()->count());
        $this->assertSame(0, Customer::query()->count());
    }

    public function test_a_phone_number_must_be_a_real_number(): void
    {
        $this->actingAsPosUser();

        foreach (['abc', '12345', '0300 12x4567', '0000000000', '+92 300 1234567 ext 9', '12345678901234567'] as $phone) {
            $this->postJson('/api/v1/pos/checkout', $this->sale(['phone' => $phone]))
                ->assertStatus(422)->assertJsonValidationErrors('phone');
        }

        foreach (['03001234567', '0300-1234567', '+92 300 1234567', '(042) 3576-1234'] as $phone) {
            $this->postJson('/api/v1/pos/checkout', $this->sale(['phone' => $phone]))->assertCreated();
        }
    }

    public function test_served_by_must_be_someone_active_on_this_branchs_team(): void
    {
        $city = Branch::factory()->create();
        $theirs = Staff::factory()->create(['branch_id' => $city->id]);
        $gone = Staff::factory()->create(['branch_id' => $this->defaultBranch->id, 'status' => 'inactive']);
        $deleted = Staff::factory()->create(['branch_id' => $this->defaultBranch->id]);
        $deleted->delete();
        $this->actingAsPosUser();

        foreach ([$theirs->uuid, $gone->uuid, $deleted->uuid, (string) Str::uuid(), 'Sana'] as $staff) {
            $this->postJson('/api/v1/pos/checkout', $this->sale(['staff_uuid' => $staff]))
                ->assertStatus(422)->assertJsonValidationErrors('staff_uuid');
        }

        $this->assertSame(0, Invoice::query()->count());
        $this->assertSame(0, Booking::query()->count());
    }

    // ---- The client lands in Customers -----------------------------------

    public function test_a_new_client_from_the_till_is_in_the_admins_customers_list(): void
    {
        $this->actingAsPosUser();
        $invoice = $this->postJson('/api/v1/pos/checkout', $this->sale())->assertCreated()->json('data.invoice');

        $this->assertSame('Ayesha Khan', $invoice['customer']['name']);
        $this->assertSame('0300-1234567', $invoice['customer']['phone']);
        $customer = Customer::query()->sole();
        $this->assertSame($customer->id, Invoice::query()->sole()->customer_id);

        foreach (['branch admin' => fn () => $this->actingAsBranchAdmin(), 'super admin' => fn () => $this->actingAsSuperAdmin()] as $who => $signIn) {
            $signIn();
            $this->getJson('/api/v1/customers?search=Ayesha')->assertOk()
                ->assertJsonPath('data.0.uuid', $customer->uuid, $who)
                ->assertJsonPath('data.0.name', 'Ayesha Khan')
                ->assertJsonPath('data.0.phone', '0300-1234567');
            $this->getJson('/api/v1/customers?search=0300-123')->assertOk()->assertJsonPath('data.0.uuid', $customer->uuid);
        }
    }

    public function test_a_returning_client_is_found_by_number_however_it_is_typed_and_not_overwritten(): void
    {
        $this->actingAsPosUser();
        $this->postJson('/api/v1/pos/checkout', $this->sale())->assertCreated();

        $this->postJson('/api/v1/pos/checkout', $this->sale(['name' => 'Ayesha K.', 'phone' => '+92 300 1234567']))
            ->assertCreated()->assertJsonPath('data.invoice.customer.name', 'Ayesha Khan');
        $this->postJson('/api/v1/pos/checkout', $this->sale(['phone' => '923001234567']))->assertCreated();

        $this->assertSame(1, Customer::query()->count());
        $this->assertSame(['Ayesha Khan', '0300-1234567'], [Customer::query()->sole()->name, Customer::query()->sole()->phone]);
        $this->assertSame(3, Invoice::query()->where('customer_id', Customer::query()->sole()->id)->count());

        // A number differing in one digit is somebody else.
        $this->postJson('/api/v1/pos/checkout', $this->sale(['name' => 'Bushra', 'phone' => '03001234568']))->assertCreated();
        $this->assertSame(2, Customer::query()->count());
    }

    public function test_a_client_known_from_another_branch_is_the_same_client(): void
    {
        $city = Branch::factory()->create();
        $cityStaff = Staff::factory()->create(['branch_id' => $city->id]);

        $this->actingAsPosUser();
        $this->postJson('/api/v1/pos/checkout', $this->sale())->assertCreated();
        $this->actingAsPosUser($city);
        $this->postJson('/api/v1/pos/checkout', $this->sale(['staff_uuid' => $cityStaff->uuid, 'phone' => '03001234567']))->assertCreated();

        $this->assertSame(1, Customer::query()->count());
    }

    public function test_an_email_already_on_someone_elses_record_does_not_break_the_sale(): void
    {
        Customer::factory()->create(['email' => 'shared@example.com', 'phone' => '03219999999']);
        $this->actingAsPosUser();

        $this->postJson('/api/v1/pos/checkout', $this->sale(['email' => 'shared@example.com']))->assertCreated();

        $this->assertNull(Customer::query()->where('phone', '0300-1234567')->value('email'));
    }

    public function test_two_tills_creating_the_same_client_at_once_end_up_with_one_record(): void
    {
        // The other till's client lands (committed) right after this till
        // looked the number up and found nobody — before its own insert.
        $raced = false;
        DB::listen(function ($query) use (&$raced): void {
            if (! $raced && str_contains($query->sql, 'phone_normalized') && str_starts_with(strtolower($query->sql), 'select')) {
                $raced = true;
                DB::table('customers')->insert([
                    'uuid' => (string) Str::uuid(), 'name' => 'Ayesha (other till)', 'phone' => '03001234567',
                    'phone_normalized' => '03001234567', 'status' => 'active', 'membership_tier' => 'none',
                    'reward_points' => 0, 'created_at' => now(), 'updated_at' => now(),
                ]);
            }
        });

        $customer = DB::transaction(fn () => app(CustomerRepositoryInterface::class)->findOrCreateByPhone('Ayesha Khan', '0300 1234567'));

        $this->assertTrue($raced);
        $this->assertSame('Ayesha (other till)', $customer->name);
        $this->assertSame(1, Customer::query()->count());
    }

    public function test_the_admin_cannot_save_a_second_client_with_the_same_number(): void
    {
        Customer::factory()->create(['name' => 'Ayesha Khan', 'phone' => '03001234567']);
        $this->actingAsBranchAdmin();

        $this->postJson('/api/v1/customers', ['name' => 'Someone', 'phone' => '+92 300 1234567', 'membership_tier' => 'none', 'status' => 'active'])
            ->assertStatus(422)->assertJsonValidationErrors(['phone' => 'This number already belongs to Ayesha Khan.']);

        // Deleting a client frees the number.
        $this->actingAsSuperAdmin();
        $this->deleteJson('/api/v1/customers/'.Customer::query()->sole()->uuid)->assertOk();
        $this->postJson('/api/v1/customers', ['name' => 'Someone', 'phone' => '+92 300 1234567', 'membership_tier' => 'none', 'status' => 'active'])->assertCreated();
    }

    // ---- Served by -------------------------------------------------------

    public function test_the_bill_names_the_stylist_who_served_not_the_till_login(): void
    {
        $till = $this->actingAsPosUser();
        $till->update(['name' => 'Staff']);

        $invoice = $this->postJson('/api/v1/pos/checkout', $this->sale())
            ->assertCreated()
            ->assertJsonPath('data.invoice.served_by.name', 'Sana Iqbal')
            ->json('data.invoice');

        $row = Invoice::query()->sole();
        $this->assertSame([$this->sana->id, 'Sana Iqbal'], [$row->staff_id, $row->staff_name]);
        $this->assertSame($this->sana->id, Booking::query()->sole()->staff_id);

        // Reopened later — after she's renamed and has left — it still names her as she was.
        $this->sana->update(['name' => 'Sana I. (left)', 'status' => 'inactive']);
        $this->actingAsBranchAdmin();
        $this->getJson("/api/v1/invoices/{$invoice['uuid']}")->assertJsonPath('data.served_by.name', 'Sana Iqbal');
        $this->getJson('/api/v1/invoices')->assertJsonPath('data.0.served_by.name', 'Sana Iqbal');
        $this->get("/api/v1/invoices/{$invoice['uuid']}/pdf")->assertOk();
        $this->assertStringContainsString('Sana Iqbal', view('pdf.invoice', ['invoice' => $row->fresh()])->render());
    }

    public function test_an_appointment_bill_names_who_served(): void
    {
        $nobody = Booking::factory()->create(['staff_id' => null, 'service_id' => $this->service->id, 'price' => 3000, 'status' => 'approved', 'branch_id' => $this->defaultBranch->id]);
        $booked = Booking::factory()->create(['staff_id' => $this->sana->id, 'service_id' => $this->service->id, 'price' => 3000, 'status' => 'approved']);
        $hira = Staff::factory()->create(['branch_id' => $this->defaultBranch->id, 'name' => 'Hira']);
        $this->actingAsPosUser();

        $this->postJson("/api/v1/pos/appointments/{$nobody->uuid}/checkout", [])
            ->assertStatus(422)->assertJsonValidationErrors(['staff_uuid' => 'Choose who served the client.']);
        $this->postJson("/api/v1/pos/appointments/{$nobody->uuid}/checkout", ['staff_uuid' => $hira->uuid])
            ->assertCreated()->assertJsonPath('data.invoice.served_by.name', 'Hira');
        $this->assertSame($hira->id, $nobody->fresh()->staff_id);

        // Booked with Sana; Hira stepped in.
        $this->postJson("/api/v1/pos/appointments/{$booked->uuid}/checkout", ['staff_uuid' => $hira->uuid])
            ->assertCreated()->assertJsonPath('data.invoice.served_by.name', 'Hira');
        $this->assertSame($hira->id, $booked->fresh()->staff_id);
    }

    public function test_a_bill_raised_in_the_admin_panel_for_an_appointment_names_its_stylist(): void
    {
        $completed = Booking::factory()->create(['staff_id' => $this->sana->id, 'service_id' => $this->service->id, 'price' => 3000, 'status' => 'approved']);
        $formBill = Booking::factory()->create(['staff_id' => $this->sana->id, 'service_id' => $this->service->id, 'price' => 3000, 'status' => 'completed']);
        $nobody = Booking::factory()->create(['staff_id' => null, 'service_id' => $this->service->id, 'price' => 3000, 'status' => 'approved', 'branch_id' => $this->defaultBranch->id]);
        $this->actingAsBranchAdmin();

        // Complete (raises the bill)…
        $this->postJson("/api/v1/appointments/{$completed->uuid}/complete")->assertOk();
        $bill = Invoice::query()->where('booking_id', $completed->id)->sole();
        $this->assertSame([$this->sana->id, 'Sana Iqbal'], [$bill->staff_id, $bill->staff_name]);
        $this->getJson("/api/v1/invoices/{$bill->uuid}")->assertJsonPath('data.served_by.name', 'Sana Iqbal');

        // …and the admin invoice form, for an appointment.
        $this->postJson('/api/v1/invoices', [
            'customer_uuid' => $formBill->customer->uuid, 'booking_uuid' => $formBill->uuid, 'issue_date' => now()->toDateString(),
            'items' => [['description' => 'Gel Manicure', 'quantity' => 1, 'unit_price' => 3000]],
        ])->assertCreated()->assertJsonPath('data.served_by.name', 'Sana Iqbal');

        // Nobody assigned: nobody named (never a made-up name).
        $this->postJson("/api/v1/appointments/{$nobody->uuid}/complete")->assertOk();
        $this->assertNull(Invoice::query()->where('booking_id', $nobody->id)->sole()->staff_name);
    }

    public function test_a_till_bills_an_appointment_only_through_its_checkout(): void
    {
        $booking = Booking::factory()->create(['staff_id' => $this->sana->id, 'price' => 3000, 'status' => 'approved']);
        $this->actingAsPosUser();

        $this->postJson("/api/v1/appointments/{$booking->uuid}/complete")->assertForbidden();
        $this->postJson("/api/v1/appointments/{$booking->uuid}/payment", ['payment_status' => 'paid', 'payment_method' => 'cash'])->assertForbidden();

        $this->assertSame(0, Invoice::query()->count());
        $this->assertSame('approved', $booking->fresh()->status->value);
        // The till's own appointment actions still work.
        $this->postJson("/api/v1/pos/appointments/{$booking->uuid}/checkout", ['payment_method' => 'cash'])->assertCreated();
    }

    public function test_an_appointment_cannot_be_credited_to_another_branchs_stylist(): void
    {
        $theirs = Staff::factory()->create(['branch_id' => Branch::factory()->create()->id]);
        $booking = Booking::factory()->create(['staff_id' => $this->sana->id, 'status' => 'approved']);
        $this->actingAsPosUser();

        $this->postJson("/api/v1/pos/appointments/{$booking->uuid}/checkout", ['staff_uuid' => $theirs->uuid])
            ->assertStatus(422)->assertJsonValidationErrors('staff_uuid');
        $this->assertSame($this->sana->id, $booking->fresh()->staff_id);
    }
}
