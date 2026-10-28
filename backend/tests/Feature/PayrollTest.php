<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\InvoicePaymentStatus;
use App\Models\Branch;
use App\Models\CommissionEntry;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Payroll;
use App\Models\PayrollPayment;
use App\Models\Product;
use App\Models\SalaryAdvance;
use App\Models\Service;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Staff salary, commission, incentives and payroll — every rule the module
 * promises: what earns commission (and what never does), that nothing is
 * counted or recovered twice, that money can't be overpaid, and that every
 * correction leaves history behind.
 */
class PayrollTest extends TestCase
{
    use RefreshDatabase;

    private string $period;

    protected function setUp(): void
    {
        parent::setUp();
        $this->period = Carbon::now(config('app.timezone'))->format('Y-m');
    }

    private function owner(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    private function branchAdmin(?Branch $branch = null): User
    {
        $user = User::factory()->branchAdmin($branch)->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    private function staffMember(array $attributes = []): Staff
    {
        return Staff::factory()->create(array_merge(['hired_at' => now()->subYear()->toDateString()], $attributes));
    }

    /** Pay terms that have applied since long before the month under test. */
    private function terms(Staff $staff, array $overrides = []): void
    {
        $this->postJson("/api/v1/staff/{$staff->uuid}/salary-profile", array_merge([
            'effective_from' => now()->subMonths(6)->startOfMonth()->toDateString(),
            'salary_type' => 'fixed',
            'base_salary' => 50000,
        ], $overrides))->assertCreated();
    }

    /** A bill the staff member served, with its lines. Lines: [serviceOrProduct, amount]. */
    private function sale(Staff $staff, array $lines, string $status = 'paid', array $invoice = []): Invoice
    {
        $subtotal = array_sum(array_column($lines, 1));
        $discount = $invoice['discount_amount'] ?? 0;
        $bill = Invoice::factory()->create(array_merge([
            'branch_id' => $staff->branch_id,
            'staff_id' => $staff->getKey(),
            'issue_date' => Carbon::now(config('app.timezone'))->startOfMonth()->toDateString(),
            'subtotal' => $subtotal,
            'discount_amount' => $discount,
            'total' => $subtotal - $discount,
            'paid_amount' => $status === 'paid' ? $subtotal - $discount : 0,
            'payment_status' => $status,
        ], $invoice));

        foreach ($lines as [$what, $amount]) {
            InvoiceItem::query()->create([
                'invoice_id' => $bill->getKey(),
                'service_id' => $what instanceof Service ? $what->getKey() : null,
                'product_id' => $what instanceof Product ? $what->getKey() : null,
                'description' => $what->name,
                'quantity' => 1,
                'unit_price' => $amount,
                'list_price' => $amount,
                'amount' => $amount,
            ]);
        }

        return $bill;
    }

    private function generate(Staff $staff, ?string $period = null)
    {
        return $this->postJson('/api/v1/payroll', ['staff_uuid' => $staff->uuid, 'period' => $period ?? $this->period]);
    }

    private function service(string $name = 'Gel Manicure'): Service
    {
        return Service::factory()->create(['name' => $name]);
    }

    private function product(Staff $staff, string $name = 'Gel Polish'): Product
    {
        return Product::factory()->forBranch(Branch::query()->findOrFail($staff->branch_id))->create(['name' => $name]);
    }

    // ── Pay terms ────────────────────────────────────────────────────────────

    public function test_fixed_salary_payroll_is_the_base_salary(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff);

        $this->generate($staff)->assertCreated()
            ->assertJsonPath('data.status', 'draft')
            ->assertJsonPath('data.payment_status', 'unpaid')
            ->assertJsonPath('data.base_amount', 50000)
            ->assertJsonPath('data.net_payable', 50000)
            ->assertJsonPath('data.remaining_balance', 50000);
    }

    public function test_a_salary_change_is_effective_dated_and_prorated_by_day(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $month = Carbon::now(config('app.timezone'))->subMonth()->startOfMonth();
        $this->terms($staff, ['effective_from' => $month->copy()->subMonths(2)->toDateString(), 'base_salary' => 30000]);
        $this->terms($staff, ['effective_from' => $month->copy()->day(16)->toDateString(), 'base_salary' => 60000]);

        $days = $month->daysInMonth;
        $expected = round(30000 * 15 / $days, 2) + round(60000 * ($days - 15) / $days, 2);

        $response = $this->generate($staff, $month->format('Y-m'))->assertCreated();
        $this->assertEqualsWithDelta($expected, $response->json('data.base_amount'), 0.001);

        // The staff record shows today's base salary, and the history keeps both rows.
        $this->assertSame('60000.00', $staff->fresh()->salary);
        $this->getJson("/api/v1/staff/{$staff->uuid}/salary-profile")->assertOk()->assertJsonCount(2, 'data.history');
    }

    public function test_two_salary_changes_cannot_share_an_effective_date(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['effective_from' => '2026-01-01']);

        $this->postJson("/api/v1/staff/{$staff->uuid}/salary-profile", ['effective_from' => '2026-01-01', 'salary_type' => 'fixed', 'base_salary' => 1])
            ->assertStatus(422)->assertJsonValidationErrors(['effective_from']);
    }

    public function test_pay_terms_are_validated_for_their_salary_type(): void
    {
        $this->owner();
        $staff = $this->staffMember();

        $this->postJson("/api/v1/staff/{$staff->uuid}/salary-profile", ['effective_from' => '2026-01-01', 'salary_type' => 'fixed_commission', 'base_salary' => 1000])
            ->assertStatus(422)->assertJsonValidationErrors(['commission_basis', 'commission_rate']);

        $this->postJson("/api/v1/staff/{$staff->uuid}/salary-profile", ['effective_from' => '2026-01-01', 'salary_type' => 'fixed_commission', 'base_salary' => 1000, 'commission_basis' => 'selected_services', 'commission_rate' => 10])
            ->assertStatus(422)->assertJsonValidationErrors(['service_uuids']);

        $this->postJson("/api/v1/staff/{$staff->uuid}/salary-profile", ['effective_from' => '2026-01-01', 'salary_type' => 'fixed_incentive', 'base_salary' => 1000, 'incentive_type' => 'percentage', 'incentive_value' => 150])
            ->assertStatus(422)->assertJsonValidationErrors(['incentive_value']);

        $this->postJson("/api/v1/staff/{$staff->uuid}/salary-profile", ['effective_from' => '2026-01-01', 'salary_type' => 'fixed'])
            ->assertStatus(422)->assertJsonValidationErrors(['base_salary']);
    }

    public function test_a_staff_member_without_pay_terms_cannot_be_given_a_payroll(): void
    {
        $this->owner();
        $staff = $this->staffMember();

        $this->generate($staff)->assertStatus(422)->assertJsonValidationErrors(['staff_uuid']);
    }

    public function test_payroll_cannot_be_generated_for_a_future_month(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff);

        $this->generate($staff, Carbon::now(config('app.timezone'))->addMonth()->format('Y-m'))->assertStatus(422)->assertJsonValidationErrors(['period']);
    }

    // ── Commission ───────────────────────────────────────────────────────────

    public function test_commission_is_a_percentage_of_paid_service_sales(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['salary_type' => 'fixed_commission', 'commission_basis' => 'services', 'commission_rate' => 10]);
        $manicure = $this->service();
        $this->sale($staff, [[$manicure, 1000], [$this->service('Pedicure'), 2000]]);
        $this->sale($staff, [[$this->product($staff), 500]]); // a product — not under a "services" basis

        $this->generate($staff)->assertCreated()
            ->assertJsonPath('data.commission_amount', 300)
            ->assertJsonPath('data.net_payable', 50300);
    }

    public function test_commission_can_be_limited_to_selected_services(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $gel = $this->service('Gel Manicure');
        $other = $this->service('Pedicure');
        $this->terms($staff, ['salary_type' => 'commission_only', 'commission_basis' => 'selected_services', 'commission_rate' => 20, 'service_uuids' => [$gel->uuid]]);
        $this->sale($staff, [[$gel, 1000], [$other, 5000]]);

        $this->generate($staff)->assertCreated()
            ->assertJsonPath('data.base_amount', 0)
            ->assertJsonPath('data.commission_amount', 200)
            ->assertJsonPath('data.net_payable', 200);
    }

    public function test_commission_on_product_sales_ignores_services(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['salary_type' => 'commission_only', 'commission_basis' => 'product_sales', 'commission_rate' => 5]);
        $this->sale($staff, [[$this->product($staff), 2000], [$this->service(), 9000]]);

        $this->generate($staff)->assertCreated()->assertJsonPath('data.commission_amount', 100);
    }

    public function test_commission_on_all_sales_covers_services_and_products(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['salary_type' => 'commission_only', 'commission_basis' => 'all_sales', 'commission_rate' => 10]);
        $this->sale($staff, [[$this->product($staff), 1000], [$this->service(), 1000]]);

        $this->generate($staff)->assertCreated()->assertJsonPath('data.commission_amount', 200);
    }

    public function test_commission_is_on_what_the_customer_paid_after_the_bill_discount(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['salary_type' => 'commission_only', 'commission_basis' => 'services', 'commission_rate' => 10]);
        $this->sale($staff, [[$this->service(), 1000]], 'paid', ['discount_amount' => 200]);

        $this->generate($staff)->assertCreated()->assertJsonPath('data.commission_amount', 80);
    }

    public function test_unpaid_voided_refunded_cancelled_and_other_staffs_sales_earn_nothing(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['salary_type' => 'commission_only', 'commission_basis' => 'services', 'commission_rate' => 10]);
        $svc = $this->service();

        $this->sale($staff, [[$svc, 1000]], InvoicePaymentStatus::Unpaid->value);
        $this->sale($staff, [[$svc, 1000]], InvoicePaymentStatus::PartiallyPaid->value);
        $this->sale($staff, [[$svc, 1000]], InvoicePaymentStatus::Refunded->value);
        $this->sale($staff, [[$svc, 1000]], InvoicePaymentStatus::Cancelled->value);
        $this->sale($staff, [[$svc, 1000]], 'paid', ['voided_at' => now()]);
        $this->sale($this->staffMember(), [[$svc, 1000]]); // someone else's

        $this->generate($staff)->assertStatus(422); // nothing earned, so nothing to pay
        $this->assertSame(0, CommissionEntry::query()->count());
    }

    public function test_a_sale_is_never_paid_out_twice(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['salary_type' => 'fixed_commission', 'commission_basis' => 'services', 'commission_rate' => 10]);
        $this->sale($staff, [[$this->service(), 1000]]);

        $first = Carbon::now(config('app.timezone'))->subMonth()->format('Y-m');
        $this->generate($staff, $this->period)->assertCreated()->assertJsonPath('data.commission_amount', 100);

        // The same sale cannot reappear in another month's payroll.
        $this->generate($staff, $first)->assertCreated()->assertJsonPath('data.commission_amount', 0);
        $this->assertSame(1, CommissionEntry::query()->count());
        $this->assertDatabaseCount('commission_entries', 1);
    }

    public function test_recalculating_a_draft_does_not_double_count_commission(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['salary_type' => 'fixed_commission', 'commission_basis' => 'services', 'commission_rate' => 10]);
        $this->sale($staff, [[$this->service(), 1000]]);

        $uuid = $this->generate($staff)->assertCreated()->json('data.uuid');
        $this->sale($staff, [[$this->service('Pedicure'), 3000]]);

        $this->postJson("/api/v1/payroll/{$uuid}/recalculate")->assertOk()->assertJsonPath('data.commission_amount', 400);
        $this->postJson("/api/v1/payroll/{$uuid}/recalculate")->assertOk()->assertJsonPath('data.commission_amount', 400);
        $this->assertSame(2, CommissionEntry::query()->count());
    }

    public function test_a_sale_not_yet_paid_is_picked_up_by_a_later_payroll(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['salary_type' => 'fixed_commission', 'commission_basis' => 'services', 'commission_rate' => 10]);
        $bill = $this->sale($staff, [[$this->service(), 1000]], 'unpaid');

        $last = Carbon::now(config('app.timezone'))->subMonth()->format('Y-m');
        $this->generate($staff, $last)->assertCreated()->assertJsonPath('data.commission_amount', 0);

        $bill->update(['payment_status' => 'paid', 'paid_amount' => 1000]);

        $this->generate($staff, $this->period)->assertCreated()->assertJsonPath('data.commission_amount', 100);
    }

    public function test_commission_is_taken_back_when_a_paid_out_sale_is_later_refunded(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['salary_type' => 'fixed_commission', 'commission_basis' => 'services', 'commission_rate' => 10]);
        $bill = $this->sale($staff, [[$this->service(), 1000]]);

        $last = Carbon::now(config('app.timezone'))->subMonth()->format('Y-m');
        $this->sale($staff, [[$this->service('Pedicure'), 2000]], 'paid', ['issue_date' => Carbon::now(config('app.timezone'))->subMonth()->startOfMonth()->toDateString()]);
        $first = $this->generate($staff, $last)->assertCreated();
        $this->assertSame(200.0, (float) $first->json('data.commission_amount'));

        // Refund the sale from the first payroll, then run the next month.
        Invoice::query()->whereDate('issue_date', Carbon::now(config('app.timezone'))->subMonth()->startOfMonth()->toDateString())->update(['payment_status' => 'refunded']);

        $next = $this->generate($staff, $this->period)->assertCreated();
        // +100 for the new sale, -200 clawed back.
        $this->assertSame(-100.0, (float) $next->json('data.commission_amount'));
        $this->assertDatabaseHas('commission_entries', ['kind' => 'clawback', 'amount' => -200]);
        unset($bill);
    }

    // ── Incentives ───────────────────────────────────────────────────────────

    public function test_a_fixed_incentive_is_paid_only_when_the_target_is_reached(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['salary_type' => 'fixed_incentive', 'incentive_type' => 'fixed', 'incentive_value' => 5000, 'incentive_target' => 10000]);

        $this->sale($staff, [[$this->service(), 9000]]);
        $this->postJson('/api/v1/payroll', ['staff_uuid' => $staff->uuid, 'period' => $this->period])->assertCreated()->assertJsonPath('data.incentive_amount', 0);
    }

    public function test_a_fixed_incentive_is_paid_once_the_target_is_met(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['salary_type' => 'fixed_incentive', 'incentive_type' => 'fixed', 'incentive_value' => 5000, 'incentive_target' => 10000]);
        $this->sale($staff, [[$this->service(), 6000], [$this->product($staff), 4000]]);

        $this->generate($staff)->assertCreated()
            ->assertJsonPath('data.incentive_amount', 5000)
            ->assertJsonPath('data.net_payable', 55000);
    }

    public function test_a_percentage_incentive_applies_only_above_the_target(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['salary_type' => 'fixed_incentive', 'incentive_type' => 'percentage', 'incentive_value' => 10, 'incentive_target' => 20000]);
        $this->sale($staff, [[$this->service(), 30000]]);

        $this->generate($staff)->assertCreated()->assertJsonPath('data.incentive_amount', 1000); // 10% of the 10,000 above target
    }

    // ── Bonuses, deductions, advances ────────────────────────────────────────

    public function test_bonuses_and_deductions_flow_into_the_payroll_and_are_locked_afterwards(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff);

        $bonus = $this->postJson('/api/v1/payroll/adjustments', ['staff_uuid' => $staff->uuid, 'period' => $this->period, 'kind' => 'earning', 'category' => 'bonus', 'amount' => 2000, 'reason' => 'Eid'])->assertCreated()->json('data.uuid');
        $this->postJson('/api/v1/payroll/adjustments', ['staff_uuid' => $staff->uuid, 'period' => $this->period, 'kind' => 'deduction', 'category' => 'late', 'amount' => 500])->assertCreated();

        $this->generate($staff)->assertCreated()
            ->assertJsonPath('data.other_earnings', 2000)
            ->assertJsonPath('data.other_deductions', 500)
            ->assertJsonPath('data.net_payable', 51500);

        $this->putJson("/api/v1/payroll/adjustments/{$bonus}", ['amount' => 1])->assertStatus(422);
        $this->deleteJson("/api/v1/payroll/adjustments/{$bonus}")->assertStatus(422);
    }

    public function test_an_adjustment_type_must_match_its_kind(): void
    {
        $this->owner();
        $staff = $this->staffMember();

        $this->postJson('/api/v1/payroll/adjustments', ['staff_uuid' => $staff->uuid, 'period' => $this->period, 'kind' => 'deduction', 'category' => 'bonus', 'amount' => 100])
            ->assertStatus(422)->assertJsonValidationErrors(['category']);
    }

    public function test_deductions_cannot_push_pay_below_zero(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['base_salary' => 1000]);
        $this->postJson('/api/v1/payroll/adjustments', ['staff_uuid' => $staff->uuid, 'period' => $this->period, 'kind' => 'deduction', 'category' => 'penalty', 'amount' => 5000])->assertCreated();

        $this->generate($staff)->assertCreated()->assertJsonPath('data.net_payable', 0)->assertJsonPath('data.other_deductions', 1000);
    }

    public function test_an_advance_is_recovered_in_instalments_and_never_more_than_owed(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['base_salary' => 10000]);
        $advance = $this->postJson('/api/v1/payroll/advances', [
            'staff_uuid' => $staff->uuid, 'amount' => 5000, 'installment_amount' => 3000, 'issued_on' => now()->subMonths(2)->toDateString(), 'payment_method' => 'cash', 'reason' => 'Rent',
        ])->assertCreated()->json('data.uuid');

        $months = collect([2, 1, 0])->map(fn (int $ago) => Carbon::now(config('app.timezone'))->subMonths($ago)->format('Y-m'));

        $this->generate($staff, $months[0])->assertCreated()->assertJsonPath('data.advance_recovery', 3000)->assertJsonPath('data.net_payable', 7000);
        $this->generate($staff, $months[1])->assertCreated()->assertJsonPath('data.advance_recovery', 2000)->assertJsonPath('data.net_payable', 8000); // only 2,000 was left
        $this->generate($staff, $months[2])->assertCreated()->assertJsonPath('data.advance_recovery', 0)->assertJsonPath('data.net_payable', 10000);

        $this->getJson('/api/v1/payroll/advances')->assertJsonPath('data.0.status', 'settled')->assertJsonPath('data.0.outstanding', 0);
        $this->assertSame('5000.00', SalaryAdvance::query()->where('uuid', $advance)->value('recovered_amount'));
    }

    public function test_an_advance_recovery_never_exceeds_the_pay_available(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['base_salary' => 4000]);
        $this->postJson('/api/v1/payroll/advances', ['staff_uuid' => $staff->uuid, 'amount' => 9000, 'issued_on' => now()->subMonth()->toDateString(), 'payment_method' => 'cash'])->assertCreated();

        $this->generate($staff)->assertCreated()->assertJsonPath('data.advance_recovery', 4000)->assertJsonPath('data.net_payable', 0);
        $this->assertSame(5000.0, SalaryAdvance::query()->first()->outstanding());
    }

    public function test_voiding_a_payroll_gives_back_its_advance_recovery_and_commission_claims(): void
    {
        $owner = $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['salary_type' => 'fixed_commission', 'commission_basis' => 'services', 'commission_rate' => 10]);
        $this->sale($staff, [[$this->service(), 1000]]);
        $this->postJson('/api/v1/payroll/advances', ['staff_uuid' => $staff->uuid, 'amount' => 2000, 'issued_on' => now()->subMonth()->toDateString(), 'payment_method' => 'cash'])->assertCreated();

        $uuid = $this->generate($staff)->assertCreated()->json('data.uuid');
        $this->assertSame(1, CommissionEntry::query()->count());

        $this->postJson("/api/v1/payroll/{$uuid}/void", ['reason' => 'Wrong month'])->assertOk()->assertJsonPath('data.status', 'voided');

        $this->assertSame(0, CommissionEntry::query()->count());
        $advance = SalaryAdvance::query()->first();
        $this->assertSame('0.00', $advance->recovered_amount);
        $this->assertSame('active', $advance->status);
        $this->assertDatabaseHas('payrolls', ['uuid' => $uuid, 'voided_by' => $owner->getKey(), 'active_key' => null]);

        // The month can now be generated again, correctly.
        $this->generate($staff)->assertCreated()->assertJsonPath('data.commission_amount', 100);
        $this->assertDatabaseCount('payrolls', 2); // the voided one stays on record
    }

    public function test_issuing_an_advance_books_a_salaries_expense_and_cancelling_trashes_it(): void
    {
        $this->owner();
        $staff = $this->staffMember();

        $uuid = $this->postJson('/api/v1/payroll/advances', ['staff_uuid' => $staff->uuid, 'amount' => 3000, 'issued_on' => now()->toDateString(), 'payment_method' => 'jazzcash'])->assertCreated()->json('data.uuid');
        $this->assertDatabaseHas('expenses', ['category' => 'salaries', 'amount' => 3000, 'payment_method' => 'online']);

        $this->postJson("/api/v1/payroll/advances/{$uuid}/cancel", ['reason' => 'Typed wrong person'])->assertOk()->assertJsonPath('data.status', 'cancelled');
        $this->assertSame(0, Expense::query()->count());
        $this->assertSame(1, Expense::onlyTrashed()->count());
        $this->postJson("/api/v1/payroll/advances/{$uuid}/cancel", ['reason' => 'again'])->assertStatus(422);
    }

    public function test_an_advance_that_has_been_recovered_from_cannot_be_cancelled(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff);
        $uuid = $this->postJson('/api/v1/payroll/advances', ['staff_uuid' => $staff->uuid, 'amount' => 1000, 'issued_on' => now()->subMonth()->toDateString(), 'payment_method' => 'cash'])->assertCreated()->json('data.uuid');
        $this->generate($staff)->assertCreated();

        $this->postJson("/api/v1/payroll/advances/{$uuid}/cancel", ['reason' => 'oops'])->assertStatus(422);
    }

    // ── Workflow ─────────────────────────────────────────────────────────────

    public function test_only_one_live_payroll_exists_per_staff_member_and_month(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff);

        $this->generate($staff)->assertCreated();
        $this->generate($staff)->assertStatus(422)->assertJsonValidationErrors(['period']);
        $this->assertDatabaseCount('payrolls', 1);
    }

    public function test_a_payroll_moves_draft_to_pending_to_approved(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff);
        $uuid = $this->generate($staff)->assertCreated()->json('data.uuid');

        $this->postJson("/api/v1/payroll/{$uuid}/submit")->assertOk()->assertJsonPath('data.status', 'pending_approval');
        $this->postJson("/api/v1/payroll/{$uuid}/submit")->assertStatus(422);
        $this->postJson("/api/v1/payroll/{$uuid}/return-to-draft")->assertOk()->assertJsonPath('data.status', 'draft');
        $this->postJson("/api/v1/payroll/{$uuid}/submit")->assertOk();
        $this->postJson("/api/v1/payroll/{$uuid}/approve")->assertOk()->assertJsonPath('data.status', 'approved');

        // Past approval it is frozen.
        $this->postJson("/api/v1/payroll/{$uuid}/recalculate")->assertStatus(422);
        $this->postJson("/api/v1/payroll/{$uuid}/approve")->assertStatus(422);
    }

    public function test_a_branch_admin_can_prepare_but_not_approve_void_or_reverse(): void
    {
        $branch = Branch::factory()->create();
        $this->branchAdmin($branch);
        $staff = $this->staffMember(['branch_id' => $branch->getKey()]);
        $this->terms($staff);

        $uuid = $this->generate($staff)->assertCreated()->json('data.uuid');
        $this->postJson("/api/v1/payroll/{$uuid}/submit")->assertOk();

        $this->postJson("/api/v1/payroll/{$uuid}/approve")->assertForbidden();
        $this->postJson("/api/v1/payroll/{$uuid}/void", ['reason' => 'no'])->assertForbidden();
        $this->postJson('/api/v1/payroll/payments/'.fake()->uuid().'/reverse', ['reason' => 'no'])->assertForbidden();
    }

    public function test_payroll_is_closed_to_guests_and_pos_logins(): void
    {
        $this->getJson('/api/v1/payroll')->assertUnauthorized();

        Sanctum::actingAs(User::factory()->posUser()->create(), ['*']);
        $this->getJson('/api/v1/payroll')->assertForbidden();
        $this->getJson('/api/v1/payroll/reports')->assertForbidden();
    }

    public function test_a_branch_admin_only_sees_their_own_branchs_payroll(): void
    {
        $mine = Branch::factory()->create();
        $other = Branch::factory()->create();
        $theirStaff = $this->staffMember(['branch_id' => $other->getKey()]);
        $myStaff = $this->staffMember(['branch_id' => $mine->getKey()]);

        $this->owner();
        $this->terms($theirStaff);
        $this->terms($myStaff);
        $theirs = $this->generate($theirStaff)->assertCreated()->json('data.uuid');
        $this->generate($myStaff)->assertCreated();

        $this->branchAdmin($mine);
        $this->getJson('/api/v1/payroll')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson("/api/v1/payroll/{$theirs}")->assertNotFound();
        $this->generate($theirStaff)->assertNotFound(); // another branch's staff member simply does not exist for them
    }

    // ── Payments ─────────────────────────────────────────────────────────────

    private function approvedPayroll(Staff $staff): string
    {
        $uuid = $this->generate($staff)->assertCreated()->json('data.uuid');
        $this->postJson("/api/v1/payroll/{$uuid}/approve")->assertOk();

        return $uuid;
    }

    private function pay(string $payroll, float $amount, string $method = 'cash', array $extra = [])
    {
        return $this->postJson("/api/v1/payroll/{$payroll}/payments", array_merge(['amount' => $amount, 'method' => $method, 'paid_on' => now()->toDateString()], $extra));
    }

    public function test_a_payroll_must_be_approved_before_it_can_be_paid(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff);
        $uuid = $this->generate($staff)->assertCreated()->json('data.uuid');

        $this->pay($uuid, 1000)->assertStatus(422)->assertJsonValidationErrors(['amount']);
        $this->assertSame(0, PayrollPayment::query()->count());
    }

    public function test_salary_can_be_paid_in_instalments_until_it_is_settled(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['base_salary' => 30000]);
        $uuid = $this->approvedPayroll($staff);

        $this->pay($uuid, 10000, 'cash')->assertCreated();
        $this->getJson("/api/v1/payroll/{$uuid}")->assertJsonPath('data.payment_status', 'partially_paid')->assertJsonPath('data.paid_amount', 10000)->assertJsonPath('data.remaining_balance', 20000);

        $this->pay($uuid, 15000, 'bank_transfer', ['reference' => 'TRX-77'])->assertCreated();
        $this->pay($uuid, 5000, 'easypaisa')->assertCreated();
        $this->getJson("/api/v1/payroll/{$uuid}")->assertJsonPath('data.payment_status', 'paid')->assertJsonPath('data.remaining_balance', 0)->assertJsonCount(3, 'data.payments');

        // Fully paid: not a rupee more.
        $this->pay($uuid, 1)->assertStatus(422)->assertJsonValidationErrors(['amount']);
    }

    public function test_a_payment_larger_than_the_balance_is_refused(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['base_salary' => 10000]);
        $uuid = $this->approvedPayroll($staff);

        $this->pay($uuid, 4000)->assertCreated();
        $this->pay($uuid, 6000.01)->assertStatus(422)->assertJsonValidationErrors(['amount']);
        $this->assertSame('4000.00', Payroll::query()->first()->paid_amount);
    }

    public function test_every_payment_is_booked_once_as_a_salaries_expense(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['base_salary' => 20000]);
        $uuid = $this->approvedPayroll($staff);

        $this->assertSame(0, Expense::query()->count()); // approving is not spending
        $this->pay($uuid, 8000, 'jazzcash')->assertCreated();
        $this->pay($uuid, 12000, 'cash')->assertCreated();

        $this->assertSame(2, Expense::query()->count());
        $this->assertSame(20000.0, (float) Expense::query()->where('category', 'salaries')->sum('amount'));
        $this->assertDatabaseHas('expenses', ['amount' => 8000, 'payment_method' => 'online']);
        $this->assertDatabaseHas('expenses', ['amount' => 12000, 'payment_method' => 'cash']);
        $this->assertSame(2, PayrollPayment::query()->whereNotNull('expense_id')->count());
    }

    public function test_a_receipt_can_be_attached_to_a_payment(): void
    {
        Storage::fake('public');
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff);
        $uuid = $this->approvedPayroll($staff);

        $response = $this->post("/api/v1/payroll/{$uuid}/payments", [
            'amount' => 1000, 'method' => 'bank_transfer', 'paid_on' => now()->toDateString(),
            'receipt' => UploadedFile::fake()->image('slip.jpg'),
        ], ['Accept' => 'application/json'])->assertCreated();

        $this->assertNotNull($response->json('data.receipt_url'));
        Storage::disk('public')->assertExists(PayrollPayment::query()->first()->receipt_path);
    }

    public function test_reversing_a_payment_restores_the_balance_keeps_the_record_and_trashes_the_expense(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['base_salary' => 10000]);
        $uuid = $this->approvedPayroll($staff);
        $payment = $this->pay($uuid, 10000)->assertCreated()->json('data.uuid');
        $this->getJson("/api/v1/payroll/{$uuid}")->assertJsonPath('data.payment_status', 'paid');

        $this->postJson("/api/v1/payroll/payments/{$payment}/reverse", ['reason' => 'Paid the wrong person'])
            ->assertOk()->assertJsonPath('data.status', 'reversed');

        $this->getJson("/api/v1/payroll/{$uuid}")
            ->assertJsonPath('data.payment_status', 'unpaid')->assertJsonPath('data.paid_amount', 0)->assertJsonPath('data.remaining_balance', 10000);
        $this->assertDatabaseHas('payroll_payments', ['uuid' => $payment, 'status' => 'reversed']);
        $this->assertSame(0, Expense::query()->count());
        $this->assertSame(1, Expense::onlyTrashed()->count());

        // Only once, and the corrected payment goes through.
        $this->postJson("/api/v1/payroll/payments/{$payment}/reverse", ['reason' => 'again'])->assertStatus(422);
        $this->pay($uuid, 10000)->assertCreated();
        $this->assertSame(1, Expense::query()->count());
    }

    public function test_a_payroll_with_money_paid_cannot_be_voided_until_the_payments_are_reversed(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff);
        $uuid = $this->approvedPayroll($staff);
        $payment = $this->pay($uuid, 500)->assertCreated()->json('data.uuid');

        $this->postJson("/api/v1/payroll/{$uuid}/void", ['reason' => 'redo'])->assertStatus(422);

        $this->postJson("/api/v1/payroll/payments/{$payment}/reverse", ['reason' => 'redo'])->assertOk();
        $this->postJson("/api/v1/payroll/{$uuid}/void", ['reason' => 'redo'])->assertOk();
        $this->pay($uuid, 1)->assertStatus(422); // a voided payroll takes no payments
    }

    public function test_every_payroll_step_is_written_to_the_activity_log(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff);
        $uuid = $this->approvedPayroll($staff);
        $payment = $this->pay($uuid, 100)->json('data.uuid');
        $this->postJson("/api/v1/payroll/payments/{$payment}/reverse", ['reason' => 'test'])->assertOk();

        foreach (['salary_profile.created', 'payroll.generated', 'payroll.approved', 'payroll.payment_recorded', 'payroll.payment_reversed'] as $action) {
            $this->assertDatabaseHas('activity_logs', ['action' => $action]);
        }
    }

    // ── Reports ──────────────────────────────────────────────────────────────

    public function test_the_report_totals_what_was_earned_deducted_and_paid_and_leaves_voided_payrolls_out(): void
    {
        $this->owner();
        $a = $this->staffMember();
        $b = $this->staffMember();
        $this->terms($a, ['base_salary' => 30000]);
        $this->terms($b, ['base_salary' => 20000]);

        $this->postJson('/api/v1/payroll/adjustments', ['staff_uuid' => $a->uuid, 'period' => $this->period, 'kind' => 'earning', 'category' => 'bonus', 'amount' => 1000])->assertCreated();
        $this->postJson('/api/v1/payroll/adjustments', ['staff_uuid' => $a->uuid, 'period' => $this->period, 'kind' => 'deduction', 'category' => 'late', 'amount' => 400])->assertCreated();
        $aUuid = $this->approvedPayroll($a);
        $this->pay($aUuid, 10000)->assertCreated();

        $bUuid = $this->generate($b)->json('data.uuid');
        $this->postJson("/api/v1/payroll/{$bUuid}/void", ['reason' => 'test'])->assertOk();

        $report = $this->getJson("/api/v1/payroll/reports?from={$this->period}&to={$this->period}")->assertOk();
        $report->assertJsonPath('data.summary.payrolls', 1)
            ->assertJsonPath('data.summary.fixed_salary', 30000)
            ->assertJsonPath('data.summary.other_earnings', 1000)
            ->assertJsonPath('data.summary.total_deductions', 400)
            ->assertJsonPath('data.summary.net_payable', 30600)
            ->assertJsonPath('data.summary.paid', 10000)
            ->assertJsonPath('data.summary.remaining', 20600)
            ->assertJsonPath('data.summary.partial_count', 1)
            ->assertJsonPath('data.summary.total_payroll_expense', 10000);
    }

    public function test_the_report_exports_to_csv_and_excel(): void
    {
        $this->owner();
        $staff = $this->staffMember(['name' => 'Sana Ali']);
        $this->terms($staff);
        $this->generate($staff)->assertCreated();

        $csv = $this->get("/api/v1/payroll/reports/export?format=csv&from={$this->period}", ['Accept' => 'application/json'])->assertOk();
        $this->assertStringContainsString('Sana Ali', $csv->streamedContent());
        $this->assertStringContainsString('TOTAL', $csv->streamedContent());

        $this->get("/api/v1/payroll/reports/export?format=xlsx&from={$this->period}")->assertOk()
            ->assertHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }

    public function test_the_preview_shows_the_numbers_without_saving_anything(): void
    {
        $this->owner();
        $staff = $this->staffMember();
        $this->terms($staff, ['salary_type' => 'fixed_commission', 'commission_basis' => 'services', 'commission_rate' => 10]);
        $this->sale($staff, [[$this->service(), 1000]]);

        $this->getJson("/api/v1/payroll/preview?staff_uuid={$staff->uuid}&period={$this->period}")->assertOk()
            ->assertJsonPath('data.net_payable', 50100)->assertJsonPath('data.commission_sales', 1);

        $this->assertSame(0, Payroll::query()->count());
        $this->assertSame(0, CommissionEntry::query()->count());
    }

    public function test_existing_salaries_become_fixed_pay_terms_when_the_migration_runs(): void
    {
        // The migration seeds a profile for every staff member who already has a salary on file.
        $staff = Staff::factory()->create(['salary' => 45000, 'hired_at' => '2025-03-01']);
        $migration = require base_path('database/migrations/2026_10_29_100000_create_payroll_tables.php');
        $seed = new \ReflectionMethod($migration, 'seedProfilesFromCurrentSalaries');
        $seed->invoke($migration);

        $profile = DB::table('staff_salary_profiles')->where('staff_id', $staff->getKey())->first();
        $this->assertSame('fixed', $profile->salary_type);
        $this->assertEquals(45000, $profile->base_salary);
        $this->assertSame('2025-03-01', substr((string) $profile->effective_from, 0, 10));
    }
}
