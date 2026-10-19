<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\CashSession;
use App\Models\Coupon;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\Service;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Day Open → takings → Counter Close. Money belongs to the session it was
 * physically collected (or refunded) in; expected cash is derived from
 * those records alone.
 */
class CashRegisterTest extends TestCase
{
    use RefreshDatabase;

    private Service $service;

    private Staff $stylist;

    protected function setUp(): void
    {
        parent::setUp();

        config(['pos.cash_sessions.required' => true]);
        $this->service = Service::factory()->create(['price' => 5000, 'discount_price' => null]);
        $this->stylist = Staff::factory()->create(['branch_id' => $this->defaultBranch->id]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function openCounter(string $device = 'till-A', float $cash = 5000, array $extra = [])
    {
        return $this->postJson('/api/v1/pos/cash-sessions', ['device_id' => $device, 'opening_cash' => $cash, ...$extra]);
    }

    private function sell(string $session, array $extra = [])
    {
        return $this->postJson('/api/v1/pos/checkout', [
            'name' => 'Ayesha', 'phone' => '0300 1234567', 'staff_uuid' => $this->stylist->uuid,
            'service_uuids' => [$this->service->uuid], 'payment_method' => 'cash',
            'cash_session_uuid' => $session, 'idempotency_key' => (string) Str::uuid(), ...$extra,
        ]);
    }

    private function figures(string $session): array
    {
        return $this->getJson("/api/v1/pos/cash-sessions/{$session}")->assertOk()->json('data.figures');
    }

    // ---- Day Open -----------------------------------------------------------

    public function test_a_till_opens_its_counter_with_the_cash_in_the_drawer(): void
    {
        $this->actingAsPosUser();

        $session = $this->openCounter(cash: 5000, extra: ['note' => 'Float from safe'])
            ->assertCreated()
            ->assertJsonPath('data.status', 'open')
            ->assertJsonPath('data.opening_cash', 5000)
            ->assertJsonPath('data.counter.name', 'Counter 1')
            ->assertJsonPath('data.business_date', now()->toDateString())
            ->json('data');

        $this->getJson('/api/v1/pos/counter?device_id=till-A')->assertOk()->assertJsonPath('data.session.uuid', $session['uuid'])
            ->assertJsonPath('data.session.figures.expected_cash', 5000);
        $this->assertSame(['opened'], CashSession::query()->sole()->events()->pluck('type')->all());
    }

    public function test_a_counter_cannot_be_opened_twice_but_two_counters_open_side_by_side(): void
    {
        $this->actingAsPosUser();
        $this->openCounter('till-A')->assertCreated();

        $this->openCounter('till-A')->assertStatus(422)->assertJsonValidationErrors('counter');
        $this->openCounter('till-B', 2000)->assertCreated()->assertJsonPath('data.counter.name', 'Counter 2');

        $this->assertSame(2, CashSession::query()->where('status', 'open')->count());
    }

    public function test_counters_are_kept_apart_by_branch(): void
    {
        $city = Branch::factory()->create(['code' => 'CITY']);
        $this->actingAsPosUser();
        $main = $this->openCounter('till-A')->json('data.uuid');

        $this->actingAsPosUser($city);
        // The same device at another branch is that branch's own counter.
        $cityS = $this->openCounter('till-A')->assertCreated()->json('data.uuid');
        $this->getJson("/api/v1/pos/cash-sessions/{$main}")->assertNotFound();
        $this->postJson("/api/v1/pos/cash-sessions/{$main}/close", ['device_id' => 'till-A', 'counted_cash' => 5000])->assertNotFound();
        $this->sell($main)->assertNotFound();
        $this->assertNotSame($main, $cityS);
    }

    public function test_opening_cash_must_be_a_real_amount(): void
    {
        $this->actingAsPosUser();
        foreach ([-1, 'abc', null, 100000000] as $bad) {
            $this->postJson('/api/v1/pos/cash-sessions', ['device_id' => 'till-A', 'opening_cash' => $bad])
                ->assertStatus(422)->assertJsonValidationErrors('opening_cash');
        }
        $this->assertSame(0, CashSession::query()->count());
    }

    public function test_a_sale_needs_an_open_counter(): void
    {
        $this->actingAsPosUser();
        $this->postJson('/api/v1/pos/checkout', [
            'name' => 'Ayesha', 'phone' => '0300 1234567', 'staff_uuid' => $this->stylist->uuid,
            'service_uuids' => [$this->service->uuid], 'payment_method' => 'cash',
        ])->assertStatus(422)->assertJsonValidationErrors(['cash_session_uuid' => 'Open the counter (Day Open) before taking money.']);
    }

    // ---- Takings --------------------------------------------------------------

    /** The brief's example: 5,000 + 20,000 + 3,000 + 2,000 − 1,000 − 4,000 = 25,000. */
    public function test_expected_cash_is_built_from_real_cash_movements_only(): void
    {
        $this->actingAsPosUser();
        $earlier = $this->openCounter('till-A', 0)->json('data.uuid');
        $pending = $this->sell($earlier, ['amount_paid' => 0, 'phone' => '0300 7654321'])->json('data.invoice');
        $refundMe = $this->sell($earlier, ['phone' => '0300 5555555'])->json('data.invoice');
        $this->postJson("/api/v1/pos/cash-sessions/{$earlier}/close", ['device_id' => 'till-A', 'counted_cash' => 5000])->assertOk();

        $today = $this->openCounter('till-A', 5000)->json('data.uuid');
        foreach (range(1, 4) as $i) {
            $this->sell($today)->assertCreated();                       // 4 × 5,000 cash = 20,000
        }
        $this->sell($today, ['payment_method' => 'card'])->assertCreated(); // card: not drawer cash
        $this->postJson("/api/v1/pos/invoices/{$pending['uuid']}/payments", [  // earlier bill: 3,000 cash
            'client_uuid' => (string) Str::uuid(), 'amount' => 3000, 'payment_method' => 'cash', 'cash_session_uuid' => $today,
        ])->assertCreated();
        $this->postJson("/api/v1/pos/cash-sessions/{$today}/movements", ['device_id' => 'till-A', 'type' => 'cash_in', 'amount' => 2000, 'reason' => 'Change from bank'])->assertCreated();
        $this->postJson("/api/v1/pos/cash-sessions/{$today}/movements", ['device_id' => 'till-A', 'type' => 'expense', 'amount' => 2500, 'reason' => 'Cotton pads'])->assertCreated();
        $this->postJson("/api/v1/pos/cash-sessions/{$today}/movements", ['device_id' => 'till-A', 'type' => 'cash_out', 'amount' => 1500, 'reason' => 'To the safe'])->assertCreated();

        // A cash refund paid out of today's drawer (of yesterday's sale).
        $this->actingAsBranchAdmin();
        $payment = Payment::query()->whereHas('invoice', fn ($q) => $q->where('uuid', $refundMe['uuid']))->sole();
        $this->postJson("/api/v1/payments/{$payment->uuid}/refund", ['cash_session_uuid' => $today])->assertOk();
        $this->postJson("/api/v1/payments/{$payment->uuid}/refund")->assertStatus(422); // twice: refused

        $this->actingAsPosUser();
        $f = $this->figures($today);
        $this->assertSame(5000.0, (float) $f['opening_cash']);
        $this->assertSame(23000.0, (float) $f['cash_collected']);   // 20,000 sales + 3,000 recovered
        $this->assertSame(3000.0, (float) $f['recoveries_total']);
        $this->assertSame(5000.0, (float) collect($f['collected'])->firstWhere('method', 'card')['amount']);
        $this->assertSame(2000.0, (float) $f['cash_in']);
        $this->assertSame(1500.0, (float) $f['cash_out']);
        $this->assertSame(2500.0, (float) $f['expenses']);
        $this->assertSame(5000.0, (float) $f['cash_refunded']);
        // 5,000 + 23,000 + 2,000 − 5,000 − 1,500 − 2,500 = 21,000
        $this->assertSame(21000.0, (float) $f['expected_cash']);
        $this->assertSame(25000.0, (float) $f['billed_total']);     // 5 bills rung up today
        // The petty-cash expense is also a real Expense, paid from this drawer.
        $this->assertSame(1, Expense::query()->whereNotNull('cash_session_id')->count());
    }

    /** The brief's partial-payment example: 2,000 on the 17th, 3,000 on the 18th. */
    public function test_a_part_paid_bill_is_collected_in_the_session_that_takes_the_money(): void
    {
        Carbon::setTestNow('2026-10-17 15:00:00');
        $this->actingAsPosUser();
        $day1 = $this->openCounter('till-A', 0)->json('data.uuid');
        $bill = $this->sell($day1, ['amount_paid' => 2000])->assertCreated()
            ->assertJsonPath('data.invoice.paid_amount', 2000)
            ->assertJsonPath('data.invoice.remaining_amount', 3000)
            ->assertJsonPath('data.invoice.payment_status', 'partially_paid')
            ->json('data.invoice');
        $d1 = $this->figures($day1);
        $this->assertSame([2000.0, 3000.0, 5000.0], [(float) $d1['cash_collected'], (float) $d1['outstanding_total'], (float) $d1['billed_total']]);
        $this->postJson("/api/v1/pos/cash-sessions/{$day1}/close", ['device_id' => 'till-A', 'counted_cash' => 2000])->assertOk()->assertJsonPath('data.status', 'closed');

        Carbon::setTestNow('2026-10-18 12:00:00');
        $day2 = $this->openCounter('till-A', 0)->json('data.uuid');
        $this->getJson('/api/v1/pos/invoices/outstanding?search=1234567')->assertOk()->assertJsonPath('data.0.remaining_amount', 3000);
        $this->postJson("/api/v1/pos/invoices/{$bill['uuid']}/payments", [
            'client_uuid' => (string) Str::uuid(), 'amount' => 3000, 'payment_method' => 'cash', 'cash_session_uuid' => $day2,
        ])->assertCreated()->assertJsonPath('data.invoice.payment_status', 'paid');

        $d2 = $this->figures($day2);
        $this->assertSame([3000.0, 3000.0, 0.0], [(float) $d2['cash_collected'], (float) $d2['recoveries_total'], (float) $d2['billed_total']]);
        $this->assertSame(3000.0, (float) $d2['expected_cash']);
        // Day 1's closed figures are untouched.
        $this->assertSame(2000.0, (float) CashSession::query()->where('uuid', $day1)->value('expected_cash'));
        $this->assertSame(['2026-10-17', '2026-10-18'], Payment::query()->orderBy('id')->pluck('paid_at')->map->toDateString()->all());

        $this->actingAsBranchAdmin();
        $report = $this->getJson('/api/v1/reports/cash-collections?from=2026-10-18&to=2026-10-18')->assertOk()->json('data');
        $this->assertSame(3000.0, (float) $report['collected_total']);
        $this->assertSame(3000.0, (float) $report['recoveries']['total']);
    }

    public function test_the_pending_bills_search_finds_by_name_phone_or_number_only(): void
    {
        $this->actingAsPosUser();
        $s = $this->openCounter('till-A', 0)->json('data.uuid');
        $this->sell($s, ['amount_paid' => 0, 'name' => 'Ayesha Khan', 'phone' => '0300 1111111']);
        $this->sell($s, ['amount_paid' => 0, 'name' => 'Hina Ali', 'phone' => '0321 2222222']);
        $this->sell($s, ['name' => 'Paid Up', 'phone' => '0333 3333333']);

        $this->getJson('/api/v1/pos/invoices/outstanding')->assertOk()->assertJsonCount(2, 'data');
        $this->getJson('/api/v1/pos/invoices/outstanding?search=Ayesha')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.customer.name', 'Ayesha Khan');
        $this->getJson('/api/v1/pos/invoices/outstanding?search=0321-2222222')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.customer.name', 'Hina Ali');
        $this->getJson('/api/v1/pos/invoices/outstanding?search=Paid')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_overpaying_a_bill_is_refused_and_a_repeated_collection_counts_once(): void
    {
        $this->actingAsPosUser();
        $s = $this->openCounter('till-A', 0)->json('data.uuid');
        $bill = $this->sell($s, ['amount_paid' => 1000])->json('data.invoice');
        $id = (string) Str::uuid();

        $this->postJson("/api/v1/pos/invoices/{$bill['uuid']}/payments", ['client_uuid' => (string) Str::uuid(), 'amount' => 4001, 'cash_session_uuid' => $s])
            ->assertStatus(422)->assertJsonValidationErrors('amount');
        $this->postJson("/api/v1/pos/invoices/{$bill['uuid']}/payments", ['client_uuid' => $id, 'amount' => 4000, 'cash_session_uuid' => $s])->assertCreated();
        $this->postJson("/api/v1/pos/invoices/{$bill['uuid']}/payments", ['client_uuid' => $id, 'amount' => 4000, 'cash_session_uuid' => $s])->assertCreated();

        $this->assertSame(2, Payment::query()->count());
        $this->assertSame(5000.0, (float) $this->figures($s)['cash_collected']);
        $this->sell($s, ['amount_paid' => 5001])->assertStatus(422)->assertJsonValidationErrors('amount_paid');
    }

    // ---- Counter Close --------------------------------------------------------

    public function test_a_shortage_needs_a_reason_and_is_shown_as_such(): void
    {
        $this->actingAsPosUser();
        $s = $this->openCounter('till-A', 5000)->json('data.uuid');
        $this->sell($s)->assertCreated();

        $this->postJson("/api/v1/pos/cash-sessions/{$s}/close", ['device_id' => 'till-A', 'counted_cash' => 9500])
            ->assertStatus(422)->assertJsonValidationErrors(['note' => 'The counted cash is short by PKR 500.00 — say why.']);
        $closed = $this->postJson("/api/v1/pos/cash-sessions/{$s}/close", ['device_id' => 'till-A', 'counted_cash' => 9500, 'note' => 'Gave wrong change'])
            ->assertOk()->json('data');

        $this->assertSame(['closed', 10000.0, 9500.0, -500.0], [$closed['status'], (float) $closed['expected_cash'], (float) $closed['counted_cash'], (float) $closed['difference']]);
        $this->assertSame(['opened', 'closed'], CashSession::query()->sole()->events()->orderBy('id')->pluck('type')->all());
    }

    public function test_a_close_that_matched_the_tills_figure_is_kept_with_the_difference_for_review(): void
    {
        $this->actingAsPosUser();
        $s = $this->openCounter('till-A', 1000)->json('data.uuid');
        $bill = $this->sell($s)->json('data.invoice');

        // The admin pays a refund from this drawer; the till doesn't know.
        $this->actingAsBranchAdmin();
        $this->postJson("/api/v1/invoices/{$bill['uuid']}/void", ['reason' => 'Wrong client', 'cash_session_uuid' => $s])->assertOk();

        // The till counts what IT expects (6,000), with no reason to give.
        $this->actingAsPosUser();
        $closed = $this->postJson("/api/v1/pos/cash-sessions/{$s}/close", ['device_id' => 'till-A', 'counted_cash' => 6000, 'till_expected_cash' => 6000])
            ->assertOk()->json('data');

        $this->assertSame(['closed', 1000.0, 5000.0], [$closed['status'], (float) $closed['expected_cash'], (float) $closed['difference']]);
        $this->assertStringContainsString('an admin should review the difference', $closed['closing_note']);
        // A count that doesn't even match the till's own figure still needs the cashier's reason.
        $s2 = $this->openCounter('till-A', 0)->json('data.uuid');
        $this->postJson("/api/v1/pos/cash-sessions/{$s2}/close", ['device_id' => 'till-A', 'counted_cash' => 50, 'till_expected_cash' => 0])
            ->assertStatus(422)->assertJsonValidationErrors('note');
    }

    public function test_an_overage_is_shown_too(): void
    {
        $this->actingAsPosUser();
        $s = $this->openCounter('till-A', 1000)->json('data.uuid');
        $this->postJson("/api/v1/pos/cash-sessions/{$s}/close", ['device_id' => 'till-A', 'counted_cash' => 1200, 'note' => 'Tip left in drawer'])
            ->assertOk()->assertJsonPath('data.difference', 200);
    }

    public function test_a_closed_counter_takes_nothing_more_and_cannot_be_closed_twice(): void
    {
        $this->actingAsPosUser();
        $s = $this->openCounter('till-A', 0)->json('data.uuid');
        $bill = $this->sell($s, ['amount_paid' => 0])->json('data.invoice');
        $key = (string) Str::uuid();
        $this->postJson("/api/v1/pos/cash-sessions/{$s}/close", ['device_id' => 'till-A', 'counted_cash' => 0, 'client_uuid' => $key])->assertOk();

        // A repeated close (lost reply) is the same answer; a different one is refused.
        $this->postJson("/api/v1/pos/cash-sessions/{$s}/close", ['device_id' => 'till-A', 'counted_cash' => 0, 'client_uuid' => $key])->assertOk();
        $this->postJson("/api/v1/pos/cash-sessions/{$s}/close", ['device_id' => 'till-A', 'counted_cash' => 0])->assertStatus(422);

        $this->sell($s)->assertStatus(422)->assertJsonValidationErrors('cash_session_uuid');
        $this->postJson("/api/v1/pos/invoices/{$bill['uuid']}/payments", ['client_uuid' => (string) Str::uuid(), 'amount' => 100, 'cash_session_uuid' => $s])
            ->assertStatus(422)->assertJsonValidationErrors('cash_session_uuid');
        $this->postJson("/api/v1/pos/cash-sessions/{$s}/movements", ['device_id' => 'till-A', 'type' => 'cash_in', 'amount' => 10, 'reason' => 'x'])->assertStatus(422);
        $this->assertSame(1, Invoice::query()->count());
        $this->assertContains('late_transaction_refused', CashSession::query()->sole()->events()->pluck('type')->all());
    }

    public function test_only_the_counters_own_till_or_an_admin_can_close_it(): void
    {
        $this->actingAsPosUser();
        $s = $this->openCounter('till-A', 0)->json('data.uuid');

        $this->actingAsPosUser(); // another till login of the same branch, on another device
        $this->postJson("/api/v1/pos/cash-sessions/{$s}/close", ['device_id' => 'till-B', 'counted_cash' => 0])
            ->assertStatus(422)->assertJsonValidationErrors(['cash_session' => 'This session belongs to another counter.']);

        $this->actingAsPosUser(Branch::factory()->create());
        $this->postJson("/api/v1/pos/cash-sessions/{$s}/close", ['device_id' => 'till-A', 'counted_cash' => 0])->assertNotFound();

        $this->actingAsBranchAdmin();
        $this->postJson("/api/v1/pos/cash-sessions/{$s}/close", ['device_id' => 'admin', 'counted_cash' => 0])->assertOk();
    }

    public function test_a_closed_session_is_reopened_only_by_an_admin_with_a_reason_and_history_kept(): void
    {
        $this->actingAsPosUser();
        $s = $this->openCounter('till-A', 100)->json('data.uuid');
        $this->postJson("/api/v1/pos/cash-sessions/{$s}/close", ['device_id' => 'till-A', 'counted_cash' => 100])->assertOk();
        $this->postJson("/api/v1/cash-sessions/{$s}/reopen", ['reason' => 'x'])->assertForbidden();

        $this->actingAsBranchAdmin();
        $this->postJson("/api/v1/cash-sessions/{$s}/reopen", [])->assertStatus(422)->assertJsonValidationErrors('reason');
        $this->postJson("/api/v1/cash-sessions/{$s}/reopen", ['reason' => 'Counted before the last client paid'])->assertOk()->assertJsonPath('data.status', 'open');

        $session = CashSession::query()->sole();
        $this->assertSame(1, $session->reopen_count);
        $reopen = $session->events()->where('type', 'reopened')->sole();
        $this->assertSame(100.0, (float) $reopen->data['previous_close']['counted_cash']);
        $this->getJson("/api/v1/cash-sessions/{$s}")->assertOk()->assertJsonCount(3, 'data.events');
        $this->postJson("/api/v1/cash-sessions/{$s}/reopen", ['reason' => 'again'])->assertStatus(422); // already open
    }

    public function test_admins_see_every_counter_session_of_their_branch_only(): void
    {
        $city = Branch::factory()->create(['code' => 'CITY']);
        $this->actingAsPosUser();
        $this->openCounter('till-A', 100);
        $this->actingAsPosUser($city);
        $this->openCounter('till-C', 300);

        $this->actingAsBranchAdmin();
        $this->getJson('/api/v1/cash-sessions')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.opening_cash', 100);
        $this->actingAsSuperAdmin();
        $this->withHeader('X-Branch', 'all')->getJson('/api/v1/cash-sessions')->assertOk()->assertJsonCount(2, 'data');
        $this->actingAsPosUser();
        $this->getJson('/api/v1/cash-sessions')->assertForbidden();
        $this->getJson('/api/v1/reports/cash-collections?from=2026-01-01&to=2026-12-31')->assertForbidden();
    }

    public function test_voiding_a_bill_pays_its_cash_out_of_the_drawer_the_admin_names(): void
    {
        $this->actingAsPosUser();
        $s = $this->openCounter('till-A', 0)->json('data.uuid');
        $bill = $this->sell($s)->json('data.invoice');

        $this->actingAsBranchAdmin();
        $this->postJson("/api/v1/invoices/{$bill['uuid']}/void", ['reason' => 'Rung up twice', 'cash_session_uuid' => $s])->assertOk();

        $this->assertNotNull(Payment::query()->sole()->refunded_at);
        $this->actingAsPosUser();
        $f = $this->figures($s);
        $this->assertSame([5000.0, 5000.0, 0.0, 1], [(float) $f['cash_collected'], (float) $f['cash_refunded'], (float) $f['expected_cash'], $f['voided_count']]);
    }

    // ---- Offline sync -----------------------------------------------------------

    public function test_an_offline_day_open_and_its_sales_sync_exactly_once(): void
    {
        Carbon::setTestNow('2026-10-18 18:00:00');
        $this->actingAsPosUser();
        $open = ['client_uuid' => (string) Str::uuid(), 'opened_at' => '2026-10-18 11:00:00'];
        $s = $this->openCounter('till-A', 1000, $open)->assertCreated()->json('data.uuid');
        $this->assertSame($s, $this->openCounter('till-A', 1000, $open)->assertCreated()->json('data.uuid'), 'same Day Open twice = one session');

        $keys = [(string) Str::uuid(), (string) Str::uuid(), (string) Str::uuid()];
        foreach ($keys as $i => $key) {
            $sale = ['idempotency_key' => $key, 'offline_recorded_at' => "2026-10-18 1{$i}:30:00", 'phone' => "0300 100000{$i}"];
            $first = $this->sell($s, $sale)->assertCreated()->json('data.invoice.invoice_number');
            // The reply was lost; the till sends it again.
            $this->sell($s, $sale)->assertCreated()->assertJsonPath('data.invoice.invoice_number', $first);
        }

        $this->assertSame(3, Invoice::query()->count());
        $this->assertSame(3, Payment::query()->count());
        $this->assertSame(['2026-10-18 10:30:00', '2026-10-18 11:30:00', '2026-10-18 12:30:00'], Payment::query()->orderBy('id')->pluck('received_at')->map->toDateTimeString()->all());
        $this->assertSame(16000.0, (float) $this->figures($s)['expected_cash']);
    }

    public function test_a_close_waits_for_offline_sales_and_refuses_anything_it_was_not_told_about(): void
    {
        $this->actingAsPosUser();
        $s = $this->openCounter('till-A', 0)->json('data.uuid');
        $synced = (string) Str::uuid();
        $pending = (string) Str::uuid();
        $this->sell($s, ['idempotency_key' => $synced])->assertCreated();

        // The till closes while one offline sale is still in its queue.
        $this->postJson("/api/v1/pos/cash-sessions/{$s}/close", [
            'device_id' => 'till-A', 'counted_cash' => 10000, 'transactions' => [$synced, $pending], 'till_expected_cash' => 10000,
        ])->assertOk()->assertJsonPath('data.status', 'closing')->assertJsonPath('data.awaiting_transactions', 1);

        // The counter is free again; a sale it wasn't told about is refused…
        $this->sell($s)->assertStatus(422)->assertJsonValidationErrors('cash_session_uuid');
        // …the one it waits for is taken, and the session is final.
        $this->sell($s, ['idempotency_key' => $pending, 'offline_recorded_at' => now()->subMinutes(10)->toDateTimeString()])->assertCreated();

        $session = CashSession::query()->sole();
        $this->assertSame(['closed', 10000.0, 0.0], [$session->status->value, (float) $session->expected_cash, (float) $session->difference]);
        $this->assertSame(['opened', 'close_pending', 'late_transaction_refused', 'finalized'], $session->events()->orderBy('id')->pluck('type')->all());
    }

    public function test_offline_sales_take_only_cash_and_no_coupons(): void
    {
        Coupon::factory()->create(['code' => 'WELCOME10', 'discount_type' => 'percentage', 'discount_value' => 10, 'min_amount' => null]);
        $this->actingAsPosUser();
        $s = $this->openCounter('till-A', 0)->json('data.uuid');
        $offline = ['offline_recorded_at' => now()->subMinute()->toDateTimeString()];

        $this->sell($s, [...$offline, 'coupon_code' => 'WELCOME10'])->assertStatus(422)->assertJsonValidationErrors('coupon_code');
        $this->sell($s, [...$offline, 'payment_method' => 'card'])->assertStatus(422)->assertJsonValidationErrors('payment_method');
        $this->sell($s, $offline)->assertCreated();
    }

    public function test_an_offline_sale_at_an_old_menu_price_is_kept_as_paid_and_flagged(): void
    {
        $this->actingAsPosUser();
        $s = $this->openCounter('till-A', 0)->json('data.uuid');
        $this->service->update(['price' => 6000]); // the menu changed while the till was offline

        // Online, a locked price can't be changed…
        $this->sell($s, ['service_prices' => [5000]])->assertStatus(422)->assertJsonValidationErrors('service_prices.0');
        // …an offline sale charged from the till's copy of the menu is kept as paid, and flagged.
        $bill = $this->sell($s, ['service_prices' => [5000], 'offline_recorded_at' => now()->subHour()->toDateTimeString()])
            ->assertCreated()->assertJsonPath('data.invoice.total', 5000)->json('data.invoice');

        $this->assertStringContainsString('charged PKR 5,000.00 offline; the menu price is PKR 6,000.00', $bill['review_reason']);
        $this->assertNotNull($bill['offline_recorded_at']);
    }

    public function test_offline_records_from_the_future_or_too_long_ago_are_refused(): void
    {
        $this->actingAsPosUser();
        $s = $this->openCounter('till-A', 0)->json('data.uuid');

        $this->sell($s, ['offline_recorded_at' => now()->addHour()->toDateTimeString()])->assertStatus(422)->assertJsonValidationErrors('offline_recorded_at');
        $this->sell($s, ['offline_recorded_at' => now()->subDays(30)->toDateTimeString()])->assertStatus(422)->assertJsonValidationErrors('offline_recorded_at');
        $this->assertSame(0, Invoice::query()->count());
    }

    // ---- Billing tabs -----------------------------------------------------------

    public function test_an_admin_sets_each_till_logins_tab_allowance_and_the_till_cannot(): void
    {
        $till = User::factory()->posUser($this->defaultBranch)->create();
        $this->actingAsBranchAdmin();

        foreach ([1, 5, 20] as $tabs) {
            $this->putJson("/api/v1/users/{$till->uuid}", ['name' => $till->name, 'email' => $till->email, 'role' => 'pos_user', 'pos_tab_limit' => $tabs])
                ->assertOk()->assertJsonPath('data.pos_tab_limit', $tabs);
        }
        foreach ([0, -3, 51, 'many'] as $bad) {
            $this->putJson("/api/v1/users/{$till->uuid}", ['name' => $till->name, 'email' => $till->email, 'role' => 'pos_user', 'pos_tab_limit' => $bad])
                ->assertStatus(422)->assertJsonValidationErrors('pos_tab_limit');
        }

        Sanctum::actingAs($till->fresh(), ['*']);
        $this->getJson('/api/v1/pos/session')->assertOk()->assertJsonPath('data.tabs.limit', 20);
        $this->putJson("/api/v1/users/{$till->uuid}", ['name' => $till->name, 'email' => $till->email, 'role' => 'pos_user', 'pos_tab_limit' => 50])->assertForbidden();
        $this->assertSame(20, $till->fresh()->pos_tab_limit);

        // Unset: the default.
        $this->actingAsBranchAdmin();
        $this->putJson("/api/v1/users/{$till->uuid}", ['name' => $till->name, 'email' => $till->email, 'role' => 'pos_user', 'pos_tab_limit' => null])->assertOk()
            ->assertJsonPath('data.pos_tab_limit_effective', 3);
    }
}
