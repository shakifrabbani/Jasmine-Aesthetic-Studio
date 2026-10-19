<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Branch;
use App\Models\Coupon;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\Service;
use App\Models\Staff;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * The books must agree with themselves: an appointment and the bill that
 * charged it, a bill and its payments, a branch's figures and the salon's.
 * Each test here pins one way they used to drift apart.
 */
class InvoiceIntegrityTest extends TestCase
{
    use RefreshDatabase;

    private Branch $city;

    protected function setUp(): void
    {
        parent::setUp();

        $this->city = Branch::factory()->create(['name' => 'City Branch', 'code' => 'CITY']);
    }

    /** A till sale at the signed-in branch; returns the response's `data`. */
    private function sell(array $payload = [], int $price = 2500): array
    {
        $service = Service::factory()->create(['price' => $price, 'discount_price' => null]);

        return $this->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => [$service->uuid], 'payment_method' => 'cash', ...$payload]))
            ->assertStatus(201)
            ->json('data');
    }

    private function appointment(Branch $branch, array $attributes = []): Booking
    {
        return Booking::factory()->create([
            'staff_id' => Staff::factory()->create(['branch_id' => $branch->id])->id,
            'price' => 2000, 'status' => 'approved', 'scheduled_at' => now(),
            ...$attributes,
        ]);
    }

    /** @return array<string, mixed> one branch's row on the Super Admin's branch overview */
    private function overviewRow(Branch $branch): array
    {
        return collect($this->getJson('/api/v1/branches/overview')->assertOk()->json('data'))
            ->firstWhere('branch.uuid', $branch->uuid);
    }

    // ---- An appointment and its bill ------------------------------------

    public function test_an_appointment_checked_out_at_the_till_shows_its_bill_and_reads_paid(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $booking = $this->appointment($this->defaultBranch);

        $invoice = $this->postJson("/api/v1/pos/appointments/{$booking->uuid}/checkout", ['payment_method' => 'card'])
            ->assertStatus(201)
            ->assertJsonPath('data.appointment.payment_status', 'paid')
            ->json('data.invoice');

        // The Appointments list and the customer's profile read the same bill
        // the till printed — not a second number of the booking's own.
        foreach ([
            $this->getJson("/api/v1/appointments/{$booking->uuid}")->json('data'),
            $this->getJson('/api/v1/appointments')->json('data.0'),
            $this->getJson('/api/v1/customers/'.$invoice['customer']['uuid'].'/appointments')->json('data.0'),
        ] as $appointment) {
            $this->assertSame($invoice['invoice_number'], $appointment['invoice_number']);
            $this->assertSame('paid', $appointment['payment_status']);
            $this->assertSame('card', $appointment['payment_method']);
        }
    }

    public function test_marking_a_billed_appointment_paid_takes_a_real_payment_on_its_invoice(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $booking = $this->appointment($this->defaultBranch);

        // Completed from the admin panel: an unpaid bill is raised for it.
        $this->postJson("/api/v1/appointments/{$booking->uuid}/complete")->assertOk()
            ->assertJsonPath('data.invoice_number', "MAIN-{$this->year()}-00001")
            ->assertJsonPath('data.payment_status', 'unpaid');
        $this->assertSame(2000.0, (float) $this->getJson('/api/v1/finance/stats')->json('data.outstanding_payments'));

        $this->postJson("/api/v1/appointments/{$booking->uuid}/payment", ['payment_status' => 'paid', 'payment_method' => 'card'])
            ->assertOk()
            ->assertJsonPath('data.payment_status', 'paid')
            ->assertJsonPath('data.payment_method', 'card');

        $invoice = Invoice::query()->firstOrFail();
        $this->assertSame('paid', $invoice->payment_status->value);
        $this->assertSame('2000.00', $invoice->paid_amount);
        $this->assertDatabaseHas('payments', ['invoice_id' => $invoice->id, 'amount' => 2000, 'method' => 'card', 'status' => 'completed', 'branch_id' => $this->defaultBranch->id]);

        // …and every figure that counts money now sees it.
        $this->assertSame(0.0, (float) $this->getJson('/api/v1/finance/stats')->json('data.outstanding_payments'));
        $this->actingAsSuperAdmin();
        $this->assertSame(2000.0, (float) $this->getJson('/api/v1/dashboard/stats')->json('data.today_revenue'));
        $this->assertSame(2000.0, (float) $this->overviewRow($this->defaultBranch)['today_collected']);
    }

    public function test_marking_paid_twice_never_takes_the_money_twice(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $booking = $this->appointment($this->defaultBranch);
        $this->postJson("/api/v1/appointments/{$booking->uuid}/complete")->assertOk();

        $this->postJson("/api/v1/appointments/{$booking->uuid}/payment", ['payment_status' => 'paid', 'payment_method' => 'cash'])->assertOk();
        $this->postJson("/api/v1/appointments/{$booking->uuid}/payment", ['payment_status' => 'paid', 'payment_method' => 'cash'])->assertOk();

        $this->assertSame(1, Payment::query()->count());
        $this->assertSame('2000.00', Invoice::query()->firstOrFail()->paid_amount);
    }

    public function test_a_billed_appointment_cannot_be_marked_refunded_behind_its_invoice(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $sale = $this->sell();
        $booking = Booking::query()->firstOrFail();

        $this->postJson("/api/v1/appointments/{$booking->uuid}/payment", ['payment_status' => 'refunded'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('payment_status');

        $this->assertSame('paid', Invoice::query()->where('uuid', $sale['invoice']['uuid'])->firstOrFail()->payment_status->value);
        $this->assertSame('paid', $booking->fresh()->payment_status->value);
    }

    public function test_an_unbilled_appointment_keeps_its_own_payment_flag(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $booking = $this->appointment($this->defaultBranch);

        $this->postJson("/api/v1/appointments/{$booking->uuid}/payment", ['payment_status' => 'paid', 'payment_method' => 'cash'])
            ->assertOk()
            ->assertJsonPath('data.payment_status', 'paid');

        $this->assertSame(0, Invoice::query()->count());
    }

    public function test_an_appointments_payment_status_follows_every_change_to_its_bill(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $booking = $this->appointment($this->defaultBranch);
        $this->postJson("/api/v1/appointments/{$booking->uuid}/complete")->assertOk();
        $invoice = Invoice::query()->firstOrFail();
        $status = fn (): string => $booking->fresh()->payment_status->value;

        // Part-paid is still owed.
        $this->postJson('/api/v1/payments', ['invoice_uuid' => $invoice->uuid, 'amount' => 500, 'method' => 'cash'])->assertStatus(201);
        $this->assertSame('unpaid', $status());

        $this->postJson('/api/v1/payments', ['invoice_uuid' => $invoice->uuid, 'amount' => 1500, 'method' => 'card'])->assertStatus(201);
        $this->assertSame('paid', $status());
        $this->assertNotNull($booking->fresh()->paid_at);

        // One of the two payments handed back: part-paid again.
        $this->postJson('/api/v1/payments/'.Payment::query()->where('amount', 1500)->firstOrFail()->uuid.'/refund')->assertOk();
        $this->assertSame('unpaid', $status());
        $this->assertNull($booking->fresh()->paid_at);

        // Everything handed back.
        $this->postJson('/api/v1/payments/'.Payment::query()->where('amount', 500)->firstOrFail()->uuid.'/refund')->assertOk();
        $this->assertSame('refunded', $status());
    }

    public function test_voiding_a_bill_marks_every_appointment_on_it_refunded(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $services = Service::factory()->count(2)->create(['price' => 1500, 'discount_price' => null]);
        $invoice = $this->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => $services->pluck('uuid')->all()]))->assertStatus(201)->json('data.invoice');
        $this->assertSame(['paid', 'paid'], Booking::query()->pluck('payment_status')->map->value->all());

        $this->postJson("/api/v1/invoices/{$invoice['uuid']}/void", ['reason' => 'Rung up twice'])->assertOk();

        $this->assertSame(['refunded', 'refunded'], Booking::query()->pluck('payment_status')->map->value->all());
        $this->assertSame(['cancelled', 'cancelled'], Booking::query()->pluck('status')->map->value->all());
    }

    // ---- Every bill is listed -------------------------------------------

    public function test_bills_raised_from_the_admin_panel_are_listed_alongside_till_sales(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $this->sell();
        $this->postJson('/api/v1/appointments/'.$this->appointment($this->defaultBranch)->uuid.'/complete')->assertOk();

        $this->assertSame(2, $this->getJson('/api/v1/invoices')->assertOk()->json('meta.total'));
        // The outstanding one — the bill Finance counts — can be found.
        $this->getJson('/api/v1/invoices?filter[due]=1')->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.source', 'admin');
        // The till-only view (POS dashboard links) still narrows to the till.
        $this->getJson('/api/v1/invoices?filter[source]=kiosk')->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.source', 'kiosk');
    }

    public function test_a_deleted_customer_still_shows_on_their_bill_and_can_be_searched_by_name(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $invoice = $this->sell(['name' => 'Hira Baig', 'phone' => '03001234567'])['invoice'];

        $this->actingAsSuperAdmin();
        $this->deleteJson('/api/v1/customers/'.$invoice['customer']['uuid'])->assertOk();

        $this->getJson("/api/v1/invoices/{$invoice['uuid']}")->assertOk()->assertJsonPath('data.customer.name', 'Hira Baig');
        $this->getJson('/api/v1/invoices?search=Hira')->assertOk()->assertJsonPath('meta.total', 1);
        $this->getJson('/api/v1/payments')->assertOk()->assertJsonPath('data.0.customer.name', 'Hira Baig');
    }

    // ---- A bill and its money -------------------------------------------

    public function test_an_invoice_holding_payments_cannot_be_deleted_until_the_money_is_reversed(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $uuid = $this->sell()['invoice']['uuid'];

        $this->actingAsSuperAdmin();
        $this->deleteJson("/api/v1/invoices/{$uuid}")->assertStatus(422)->assertJsonValidationErrors('invoice');
        $this->assertNotSoftDeleted('invoices', ['uuid' => $uuid]);

        // Void first: the payment is refunded, so nothing is left behind.
        $this->postJson("/api/v1/invoices/{$uuid}/void", ['reason' => 'Test sale'])->assertOk();
        $this->deleteJson("/api/v1/invoices/{$uuid}")->assertOk();
        $this->assertSoftDeleted('invoices', ['uuid' => $uuid]);

        $overview = $this->overviewRow($this->defaultBranch);
        $this->assertSame(0.0, (float) $overview['today_sales']);
        $this->assertSame(0.0, (float) $overview['today_collected']);
        $this->assertSame(0.0, (float) $this->getJson('/api/v1/dashboard/stats')->json('data.today_revenue'));
        // The refunded payment still names the bill it was taken against.
        $this->getJson('/api/v1/payments')->assertJsonPath('data.0.invoice.uuid', $uuid);
    }

    public function test_an_invoice_cannot_be_edited_to_less_than_has_been_paid(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $uuid = $this->sell()['invoice']['uuid'];
        $edit = fn (int $price) => $this->putJson("/api/v1/invoices/{$uuid}", [
            'issue_date' => now()->toDateString(),
            'items' => [['description' => 'Gel Manicure', 'quantity' => 1, 'unit_price' => $price]],
        ]);

        $edit(1000)->assertStatus(422)->assertJsonValidationErrors('items');
        $invoice = Invoice::query()->firstOrFail();
        $this->assertSame(['2500.00', '2500.00', 'paid'], [$invoice->total, $invoice->paid_amount, $invoice->payment_status->value]);
        $this->assertSame(1, $invoice->items()->count());

        // Raising it is fine — the difference simply becomes owed.
        $edit(3000)->assertOk()
            ->assertJsonPath('data.total', 3000)
            ->assertJsonPath('data.remaining_amount', 500)
            ->assertJsonPath('data.payment_status', 'partially_paid');
    }

    public function test_a_voided_invoice_cannot_be_edited(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $uuid = $this->sell()['invoice']['uuid'];
        $this->postJson("/api/v1/invoices/{$uuid}/void", ['reason' => 'Wrong items'])->assertOk();

        $this->putJson("/api/v1/invoices/{$uuid}", [
            'issue_date' => now()->toDateString(),
            'items' => [['description' => 'Rewritten', 'quantity' => 1, 'unit_price' => 9999]],
        ])->assertStatus(422)->assertJsonValidationErrors('invoice');

        $this->assertSame('2500.00', Invoice::query()->firstOrFail()->total);
    }

    public function test_a_bill_discount_always_adds_up_to_the_bill_to_the_cent(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $services = Service::factory()->count(3)->create(['price' => 100, 'discount_price' => null]);

        // 200 over three equal lines is 66.67 each — 200.01 if every line is rounded on its own.
        Coupon::factory()->create(['code' => 'LESS100', 'discount_type' => 'fixed', 'discount_value' => 100, 'min_amount' => null, 'max_discount' => null]);
        $this->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => $services->pluck('uuid')->all(), 'coupon_code' => 'LESS100']))
            ->assertStatus(201)
            ->assertJsonPath('data.invoice.total', 200);

        $this->assertSame(200.0, (float) Booking::query()->sum('price'));
        $this->assertSame(200.0, (float) $this->getJson('/api/v1/finance/stats')->json('data.today_revenue'));
    }

    // ---- A retried checkout ---------------------------------------------

    public function test_a_retried_checkout_returns_the_bill_already_issued(): void
    {
        $this->actingAsPosUser($this->defaultBranch);
        $service = Service::factory()->create(['price' => 2500, 'discount_price' => null]);
        $payload = $this->posSale(['service_uuids' => [$service->uuid], 'payment_method' => 'cash', 'idempotency_key' => (string) Str::uuid()]);

        $first = $this->postJson('/api/v1/pos/checkout', $payload)->assertStatus(201)->json('data');
        // The reply never reached the till; the cashier presses Charge again.
        $retry = $this->postJson('/api/v1/pos/checkout', $payload)->assertStatus(201)->json('data');

        $this->assertSame($first['invoice']['invoice_number'], $retry['invoice']['invoice_number']);
        $this->assertSame($first['bookings'][0]['uuid'], $retry['bookings'][0]['uuid']);
        $this->assertSame(1, Invoice::query()->count());
        $this->assertSame(1, Payment::query()->count());
        $this->assertSame(1, Booking::query()->count());

        // A new sale (new key) is still a new bill.
        $this->postJson('/api/v1/pos/checkout', [...$payload, 'idempotency_key' => (string) Str::uuid()])->assertStatus(201);
        $this->assertSame(2, Invoice::query()->count());
    }

    public function test_a_retried_appointment_checkout_returns_its_bill(): void
    {
        $this->actingAsPosUser($this->defaultBranch);
        $booking = $this->appointment($this->defaultBranch);
        $payload = ['payment_method' => 'cash', 'idempotency_key' => (string) Str::uuid()];

        $first = $this->postJson("/api/v1/pos/appointments/{$booking->uuid}/checkout", $payload)->assertStatus(201)->json('data.invoice');
        $this->postJson("/api/v1/pos/appointments/{$booking->uuid}/checkout", $payload)
            ->assertStatus(201)
            ->assertJsonPath('data.invoice.invoice_number', $first['invoice_number']);

        $this->assertSame(1, Invoice::query()->count());
        $this->assertSame(1, Payment::query()->count());
    }

    public function test_one_branch_cannot_replay_another_branchs_sale_key(): void
    {
        $key = (string) Str::uuid();
        $this->actingAsPosUser($this->city);
        $this->sell(['idempotency_key' => $key]);

        $this->actingAsPosUser($this->defaultBranch);
        $service = Service::factory()->create();
        $response = $this->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => [$service->uuid], 'idempotency_key' => $key]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('idempotency_key');

        $this->assertStringNotContainsString('CITY-', $response->getContent());
        $this->assertSame(0, Invoice::query()->where('branch_id', $this->defaultBranch->id)->count());
    }

    // ---- Branches -------------------------------------------------------

    public function test_another_branchs_bills_and_payments_are_unreachable_by_any_direct_request(): void
    {
        $this->actingAsBranchAdmin($this->city);
        $sale = $this->sell(['name' => 'Sana', 'phone' => '03009998877']);
        $invoice = $sale['invoice']['uuid'];
        $payment = Payment::query()->firstOrFail()->uuid;
        $unpaid = Invoice::factory()->create(['branch_id' => $this->city->id]);

        $this->actingAsBranchAdmin($this->defaultBranch);
        $edit = ['issue_date' => now()->toDateString(), 'items' => [['description' => 'Hijack', 'quantity' => 1, 'unit_price' => 1]]];

        $this->getJson("/api/v1/invoices/{$invoice}")->assertStatus(404);
        $this->putJson("/api/v1/invoices/{$invoice}", $edit)->assertStatus(404);
        $this->postJson("/api/v1/invoices/{$invoice}/void", ['reason' => 'Hijack'])->assertStatus(404);
        $this->postJson("/api/v1/invoices/{$invoice}/send")->assertStatus(404);
        $this->get("/api/v1/invoices/{$invoice}/pdf")->assertStatus(404);
        $this->get("/api/v1/invoices/{$invoice}/pdf?branch={$this->city->uuid}")->assertStatus(404);
        $this->getJson("/api/v1/invoices/{$invoice}/payments")->assertStatus(404);
        $this->postJson('/api/v1/payments', ['invoice_uuid' => $unpaid->uuid, 'amount' => 10, 'method' => 'cash'])->assertStatus(404);
        $this->getJson("/api/v1/payments/{$payment}")->assertStatus(404);
        $this->postJson("/api/v1/payments/{$payment}/refund")->assertStatus(404);

        // Asking for the other branch by header or query changes nothing.
        $this->withHeaders(['X-Branch' => $this->city->uuid])->getJson('/api/v1/invoices')->assertOk()->assertJsonPath('meta.total', 0);
        $this->getJson("/api/v1/invoices?branch={$this->city->uuid}")->assertOk()->assertJsonPath('meta.total', 0);
        $this->getJson('/api/v1/invoices?filter[customer]='.$sale['invoice']['customer']['uuid'])->assertOk()->assertJsonPath('meta.total', 0);
        $this->getJson('/api/v1/payments')->assertOk()->assertJsonPath('meta.total', 0);
        $this->assertStringNotContainsString('CITY-', $this->get('/api/v1/invoices/export')->streamedContent());
        $this->assertSame(0.0, (float) $this->getJson('/api/v1/kiosk/dashboard')->json('data.today.sales'));

        // Nothing over there moved.
        $theirs = Invoice::query()->where('uuid', $invoice)->firstOrFail();
        $this->assertSame(['paid', '2500.00'], [$theirs->payment_status->value, $theirs->total]);
        $this->assertSame(0, Payment::query()->where('invoice_id', $unpaid->id)->count());
        $this->assertSame('completed', Payment::query()->where('uuid', $payment)->firstOrFail()->status->value);
    }

    public function test_a_bill_stays_with_its_branch_while_the_super_admin_switches_branches(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $number = $this->sell()['invoice']['invoice_number'];

        $this->actingAsSuperAdmin();
        $listed = fn (?Branch $branch): array => $this->flushHeaders()
            ->withHeaders($branch ? ['X-Branch' => $branch->uuid] : [])
            ->getJson('/api/v1/invoices')->assertOk()->json('data.*.invoice_number');

        $this->assertSame([$number], $listed($this->defaultBranch));
        $this->assertSame([], $listed($this->city));
        $this->assertSame([$number], $listed($this->defaultBranch));
        $this->assertSame([$number], $listed(null));
        $this->assertSame($this->defaultBranch->id, Invoice::query()->firstOrFail()->branch_id);
    }

    public function test_a_super_admin_viewing_one_branch_cannot_file_an_invoice_under_another(): void
    {
        $this->actingAsSuperAdmin();
        $customer = Customer::factory()->create();

        // Used to answer 404 after the invoice had already been saved.
        $this->withHeaders(['X-Branch' => $this->defaultBranch->uuid])->postJson('/api/v1/invoices', [
            'branch_uuid' => $this->city->uuid,
            'customer_uuid' => $customer->uuid,
            'issue_date' => now()->toDateString(),
            'items' => [['description' => 'Gel Manicure', 'quantity' => 1, 'unit_price' => 100]],
        ])->assertStatus(422)->assertJsonValidationErrors('branch_uuid');

        $this->assertSame(0, Invoice::query()->count());
    }

    public function test_each_branchs_figures_add_up_to_the_salons(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $this->sell();
        $partPaid = Invoice::factory()->create(['branch_id' => $this->defaultBranch->id, 'source' => 'kiosk', 'subtotal' => 900, 'total' => 900]);
        $this->postJson('/api/v1/payments', ['invoice_uuid' => $partPaid->uuid, 'amount' => 400, 'method' => 'cash'])->assertStatus(201);

        $this->actingAsBranchAdmin($this->city);
        $this->sell([], 3200);
        $voided = $this->sell([], 1200)['invoice']['uuid'];
        $this->postJson("/api/v1/invoices/{$voided}/void", ['reason' => 'Customer left'])->assertOk();

        $this->actingAsSuperAdmin();
        $read = function (?Branch $branch): array {
            $this->flushHeaders()->withHeaders($branch ? ['X-Branch' => $branch->uuid] : []);
            $pos = $this->getJson('/api/v1/kiosk/dashboard')->assertOk()->json('data');

            return [
                'sales' => (float) $pos['today']['sales'],
                'collected' => (float) $pos['today']['collected'],
                'outstanding' => (float) $pos['outstanding'],
                'finance_revenue' => (float) $this->getJson('/api/v1/finance/stats')->json('data.today_revenue'),
                'finance_outstanding' => (float) $this->getJson('/api/v1/finance/stats')->json('data.outstanding_payments'),
                'payments' => (float) $this->getJson('/api/v1/dashboard/stats')->json('data.today_revenue'),
                'listed' => (float) collect($this->getJson('/api/v1/invoices?per_page=100')->json('data'))->where('is_voided', false)->sum('total'),
            ];
        };

        $all = $read(null);
        $main = $read($this->defaultBranch);
        $city = $read($this->city);
        $this->flushHeaders();

        foreach ($all as $figure => $value) {
            $this->assertSame($value, $main[$figure] + $city[$figure], "{$figure}: branches do not add up to the salon total");
        }

        // What each screen says about the same day, per branch:
        $this->assertSame(['sales' => 3400.0, 'collected' => 2900.0, 'outstanding' => 500.0], array_slice($main, 0, 3));
        $this->assertSame(['sales' => 3200.0, 'collected' => 3200.0, 'outstanding' => 0.0], array_slice($city, 0, 3));
        foreach ([$main, $city, $all] as $figures) {
            // Sales = money in + money still owed; the invoice list shows the same sales; the dashboard counts the same money.
            $this->assertSame($figures['sales'], $figures['collected'] + $figures['outstanding']);
            $this->assertSame($figures['sales'], $figures['listed']);
            $this->assertSame($figures['collected'], $figures['payments']);
            $this->assertSame($figures['outstanding'], $figures['finance_outstanding']);
        }

        // The Super Admin's branch cards read the same figures as each branch's own dashboard.
        foreach ([[$this->defaultBranch, $main], [$this->city, $city]] as [$branch, $figures]) {
            $row = $this->overviewRow($branch);
            $this->assertSame($figures['sales'], (float) $row['today_sales']);
            $this->assertSame($figures['collected'], (float) $row['today_collected']);
        }
    }

    public function test_the_list_the_detail_the_export_and_the_pdf_agree_on_a_bill(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $services = Service::factory()->count(2)->create(['price' => 1750, 'discount_price' => null]);
        $oil = Service::factory()->create(['name' => 'Cuticle oil', 'price' => 450, 'discount_price' => null]);
        Coupon::factory()->create(['code' => 'TEN', 'discount_type' => 'percentage', 'discount_value' => 10, 'min_amount' => null, 'max_discount' => null]);
        $invoice = $this->postJson('/api/v1/pos/checkout', $this->posSale([
            'service_uuids' => [...$services->pluck('uuid')->all(), $oil->uuid],
            'coupon_code' => 'TEN',
        ]))->assertStatus(201)->json('data.invoice');

        // 1750 + 1750 + 450 = 3950, less 10% = 3555.
        $this->assertSame([3950, 395, 3555, 3555, 0], [$invoice['subtotal'], $invoice['discount_amount'], $invoice['total'], $invoice['paid_amount'], $invoice['remaining_amount']]);

        $detail = $this->getJson("/api/v1/invoices/{$invoice['uuid']}")->json('data');
        $row = $this->getJson('/api/v1/invoices')->json('data.0');
        foreach (['invoice_number', 'subtotal', 'discount_amount', 'tax_amount', 'total', 'paid_amount', 'remaining_amount', 'payment_status'] as $field) {
            $this->assertSame($invoice[$field], $detail[$field]);
            $this->assertSame($invoice[$field], $row[$field]);
        }
        $this->assertSame(3950.0, (float) collect($detail['items'])->sum('amount'));
        $this->assertSame(3555.0, (float) collect($detail['payments'])->sum('amount'));

        $this->assertStringContainsString("{$invoice['invoice_number']},\"Test Client\",".now()->toDateString().',"3,555.00","3,555.00",0.00,Paid', $this->get('/api/v1/invoices/export')->streamedContent());
        $this->get("/api/v1/invoices/{$invoice['uuid']}/pdf")->assertOk()->assertHeader('Content-Type', 'application/pdf');
    }

    public function test_an_export_holds_every_matching_row_whatever_page_the_list_is_on(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        Invoice::factory()->count(3)->create(['branch_id' => $this->defaultBranch->id]);
        Expense::factory()->count(3)->create(['branch_id' => $this->defaultBranch->id]);

        // The list was on page 2 of 10-per-page when "Export CSV" was pressed.
        foreach (['invoices', 'expenses'] as $resource) {
            $csv = $this->get("/api/v1/{$resource}/export?page=2&per_page=10")->assertOk()->streamedContent();
            $this->assertSame(4, substr_count(trim($csv), "\n") + 1, "{$resource} export: header + 3 rows expected");
        }
    }

    // ---- Dates ----------------------------------------------------------

    public function test_a_sale_just_after_midnight_belongs_to_the_salons_new_day(): void
    {
        // 00:30 in Karachi is still 19:30 the previous day in UTC.
        Carbon::setTestNow(Carbon::parse('2026-10-13 00:30:00', 'Asia/Karachi'));
        $this->actingAsBranchAdmin($this->defaultBranch);
        $uuid = $this->sell()['invoice']['uuid'];

        $invoice = Invoice::query()->firstOrFail();
        $this->assertSame('2026-10-13', $invoice->issue_date->toDateString());
        $this->assertSame('2026-10-13', Payment::query()->firstOrFail()->paid_at->toDateString());
        $this->assertStringStartsWith('2026-10-13', $this->getJson("/api/v1/invoices/{$uuid}")->json('data.issue_date'));

        $this->getJson('/api/v1/invoices?date_from=2026-10-13&date_to=2026-10-13')->assertJsonPath('meta.total', 1);
        $this->getJson('/api/v1/invoices?date_from=2026-10-12&date_to=2026-10-12')->assertJsonPath('meta.total', 0);
        $this->getJson('/api/v1/payments?date_from=2026-10-13&date_to=2026-10-13')->assertJsonPath('meta.total', 1);
        $this->assertSame(2500.0, (float) $this->getJson('/api/v1/kiosk/dashboard')->json('data.today.sales'));

        // The next day it is yesterday's sale, not today's.
        Carbon::setTestNow(Carbon::parse('2026-10-14 09:00:00', 'Asia/Karachi'));
        $dashboard = $this->getJson('/api/v1/kiosk/dashboard')->json('data');
        $this->assertSame([0.0, 2500.0], [(float) $dashboard['today']['sales'], (float) $dashboard['yesterday_sales']]);
    }

    private function year(): int
    {
        return now()->year;
    }
}
