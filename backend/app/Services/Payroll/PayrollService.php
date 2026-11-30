<?php

declare(strict_types=1);

namespace App\Services\Payroll;

use App\Enums\AdjustmentKind;
use App\Enums\PayrollPaymentStatus;
use App\Enums\PayrollStatus;
use App\Models\CommissionEntry;
use App\Models\Payroll;
use App\Models\PayrollAdjustment;
use App\Models\PayrollAdvanceRecovery;
use App\Models\SalaryAdvance;
use App\Models\Staff;
use App\Models\User;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Support\DatabaseConflicts;
use App\Support\Like;
use App\Support\Money;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * The payroll life cycle: generate → (submit) → approve → pay (see
 * PayrollPaymentService), with void as the only way to undo an approved
 * payroll. Nothing is ever deleted: a voided payroll keeps its lines, and
 * voiding hands its commission claims, advance recoveries and adjustments
 * back so the same month can be generated again correctly.
 *
 * Guards that hold under concurrent requests (two admins clicking at once):
 *  - unique active_key: one live payroll per staff member per month;
 *  - unique(invoice_item_id, kind): a sale is paid out once;
 *  - conditional UPDATEs (never a locking read — MariaDB refuses those under
 *    snapshot isolation) for advance recovery, approval and voiding.
 */
final class PayrollService
{
    public function __construct(
        private readonly PayrollCalculator $calculator,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    /** @param  array{period?: string, status?: string, payment_status?: string, staff_uuid?: string, search?: string}  $filters */
    public function list(array $filters, int $perPage = 15): LengthAwarePaginator
    {
        return Payroll::query()->with('staff:id,uuid,name,designation,branch_id')
            ->when($filters['period'] ?? null, fn ($q, $period) => $q->where('period', $period))
            ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
            ->when($filters['payment_status'] ?? null, fn ($q, $status) => $q->where('payment_status', $status))
            ->when($filters['staff_uuid'] ?? null, fn ($q, $uuid) => $q->whereHas('staff', fn ($s) => $s->where('uuid', $uuid)))
            ->when($filters['search'] ?? null, fn ($q, $term) => $q->whereHas('staff', fn ($s) => $s->where('name', 'like', Like::contains($term))))
            ->orderByDesc('period')->orderByDesc('id')
            ->paginate($perPage);
    }

    public function find(string $uuid): Payroll
    {
        return Payroll::query()->where('uuid', $uuid)->first()
            ?? throw (new ModelNotFoundException)->setModel(Payroll::class, [$uuid]);
    }

    public function detail(Payroll $payroll): Payroll
    {
        return $payroll->load(['staff', 'items', 'payments.createdBy:id,name', 'approvedBy:id,name', 'generatedBy:id,name']);
    }

    /** What generating would produce right now — computed, not saved. @return array<string, mixed> */
    public function preview(Staff $staff, string $period): array
    {
        $this->assertPeriod($period);

        return $this->calculator->calculate($staff, $period);
    }

    public function generate(Staff $staff, string $period, ?string $notes, ?User $actor): Payroll
    {
        $this->assertPeriod($period);

        try {
            $payroll = DatabaseConflicts::retry(fn () => DB::transaction(function () use ($staff, $period, $notes, $actor): Payroll {
                $existing = Payroll::query()->where('staff_id', $staff->getKey())->where('period', $period)
                    ->where('status', '!=', PayrollStatus::Voided->value)->first();
                if ($existing) {
                    throw $this->duplicate($staff, $period, $existing);
                }

                $calc = $this->calculator->calculate($staff, $period);
                $this->assertPayable($staff, $calc);

                $payroll = new Payroll([
                    'branch_id' => $staff->branch_id,
                    'staff_id' => $staff->getKey(),
                    'period' => $period,
                    'status' => PayrollStatus::Draft,
                    'payment_status' => PayrollPaymentStatus::Unpaid,
                    'active_key' => Payroll::activeKey((int) $staff->getKey(), $period),
                    'generated_by' => $actor?->getKey(),
                    'notes' => $notes,
                ]);

                return $this->persist($payroll, $calc);
            }));
        } catch (UniqueConstraintViolationException) {
            // Lost a race with another admin generating the same month (or claiming the same sales).
            throw ValidationException::withMessages(['period' => ["A payroll for {$staff->name} for {$period} was just created by someone else — refresh to see it."]]);
        }

        $this->activityLog->log($actor, 'payroll.generated', "Payroll for {$staff->name} ({$period}) generated — net ".Money::format($payroll->net_payable), $payroll);

        return $this->detail($payroll);
    }

    /** Recalculates a draft from today's data (new bonuses, new sales…). */
    public function regenerate(Payroll $payroll, ?User $actor): Payroll
    {
        if ($payroll->status !== PayrollStatus::Draft) {
            throw ValidationException::withMessages(['payroll' => ['Only a draft payroll can be recalculated. Send a pending one back to draft first, or void an approved one.']]);
        }

        try {
            DatabaseConflicts::retry(fn () => DB::transaction(function () use ($payroll): void {
                $staff = $payroll->staff;
                $this->release($payroll);
                $calc = $this->calculator->calculate($staff, $payroll->period, (int) $payroll->getKey());
                $this->assertPayable($staff, $calc);
                $this->persist($payroll, $calc);
            }));
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['payroll' => ['Those sales were just paid out in another payroll — refresh and try again.']]);
        }

        $fresh = $payroll->fresh();
        $this->activityLog->log($actor, 'payroll.recalculated', "Payroll for {$fresh->staff->name} ({$fresh->period}) recalculated — net ".Money::format($fresh->net_payable), $fresh);

        return $this->detail($fresh);
    }

    public function submit(Payroll $payroll, ?User $actor): Payroll
    {
        $this->move($payroll, PayrollStatus::Draft, PayrollStatus::PendingApproval, 'Only a draft payroll can be sent for approval.');
        $this->activityLog->log($actor, 'payroll.submitted', "Payroll for {$payroll->staff->name} ({$payroll->period}) sent for approval", $payroll);

        return $this->detail($payroll->fresh());
    }

    public function returnToDraft(Payroll $payroll, ?User $actor): Payroll
    {
        $this->move($payroll, PayrollStatus::PendingApproval, PayrollStatus::Draft, 'Only a payroll waiting for approval can go back to draft.');
        $this->activityLog->log($actor, 'payroll.returned', "Payroll for {$payroll->staff->name} ({$payroll->period}) sent back to draft", $payroll);

        return $this->detail($payroll->fresh());
    }

    public function approve(Payroll $payroll, ?User $actor): Payroll
    {
        // A draft can be approved directly — the owner often generates and approves in one go.
        $changed = Payroll::query()->whereKey($payroll->getKey())
            ->whereIn('status', [PayrollStatus::Draft->value, PayrollStatus::PendingApproval->value])
            ->update(['status' => PayrollStatus::Approved->value, 'approved_by' => $actor?->getKey(), 'approved_at' => now()]);

        if ($changed === 0) {
            throw ValidationException::withMessages(['payroll' => ['Only a draft or pending payroll can be approved.']]);
        }

        $this->activityLog->log($actor, 'payroll.approved', "Payroll for {$payroll->staff->name} ({$payroll->period}) approved — ".Money::format($payroll->net_payable).' payable', $payroll);

        return $this->detail($payroll->fresh());
    }

    public function void(Payroll $payroll, string $reason, ?User $actor): Payroll
    {
        DatabaseConflicts::retry(fn () => DB::transaction(function () use ($payroll, $reason, $actor): void {
            // Flip the status first and only if nothing has been paid: a payment racing us either lands before
            // (we refuse) or sees "voided" and is refused itself.
            $changed = Payroll::query()->whereKey($payroll->getKey())
                ->where('status', '!=', PayrollStatus::Voided->value)
                ->where('paid_amount', '<=', 0)
                ->update([
                    'status' => PayrollStatus::Voided->value, 'active_key' => null,
                    'voided_by' => $actor?->getKey(), 'voided_at' => now(), 'void_reason' => $reason,
                ]);

            if ($changed === 0) {
                throw ValidationException::withMessages(['payroll' => [
                    $payroll->fresh()->status === PayrollStatus::Voided
                        ? 'This payroll is already voided.'
                        : 'Money has been paid against this payroll. Reverse its payments first, then void it.',
                ]]);
            }

            $this->release($payroll->fresh());
        }));

        $this->activityLog->log($actor, 'payroll.voided', "Payroll for {$payroll->staff->name} ({$payroll->period}) voided: {$reason}", $payroll);

        return $this->detail($payroll->fresh());
    }

    /** Pay can't be generated for a month that hasn't started. */
    private function assertPeriod(string $period): void
    {
        $current = Carbon::now(config('app.timezone'))->format('Y-m');
        if ($period > $current) {
            throw ValidationException::withMessages(['period' => ['Payroll cannot be generated for a future month.']]);
        }
    }

    /** @param  array<string, mixed>  $calc */
    private function assertPayable(Staff $staff, array $calc): void
    {
        if ($calc['terms'] === null) {
            throw ValidationException::withMessages(['staff_uuid' => ["{$staff->name} has no salary profile for this month. Set up their salary first."]]);
        }

        if ($calc['gross_amount'] <= 0) {
            throw ValidationException::withMessages(['period' => ["Nothing is due to {$staff->name} for {$calc['period']} — no salary, commission or incentive earned."]]);
        }
    }

    private function duplicate(Staff $staff, string $period, Payroll $existing): ValidationException
    {
        return ValidationException::withMessages(['period' => ["{$staff->name} already has a {$existing->status->label()} payroll for {$period}. Void it first if it needs redoing."]]);
    }

    private function move(Payroll $payroll, PayrollStatus $from, PayrollStatus $to, string $message): void
    {
        $changed = Payroll::query()->whereKey($payroll->getKey())->where('status', $from->value)->update(['status' => $to->value]);

        if ($changed === 0) {
            throw ValidationException::withMessages(['payroll' => [$message]]);
        }
    }

    /**
     * Writes a calculation onto the payroll: totals, payslip lines, the commission claims, the advance
     * recoveries and the adjustments it consumed.
     *
     * @param  array<string, mixed>  $calc
     */
    private function persist(Payroll $payroll, array $calc): Payroll
    {
        $terms = $calc['terms'];

        $payroll->fill([
            'period' => $calc['period'],
            'period_start' => $calc['period_start'],
            'period_end' => $calc['period_end'],
            'salary_type' => $terms->salary_type,
            'base_amount' => $calc['base_amount'],
            'commission_amount' => $calc['commission_amount'],
            'incentive_amount' => $calc['incentive_amount'],
            'other_earnings' => $calc['other_earnings'],
            'gross_amount' => $calc['gross_amount'],
            'advance_recovery' => $calc['advance_recovery'],
            'other_deductions' => $calc['other_deductions'],
            'total_deductions' => $calc['total_deductions'],
            'net_payable' => $calc['net_payable'],
            'rule_snapshot' => [
                'salary_type' => $terms->salary_type->value,
                'effective_from' => $terms->effective_from->toDateString(),
                'base_salary' => (float) $terms->base_salary,
                'commission_basis' => $terms->commission_basis?->value,
                'commission_rate' => (float) $terms->commission_rate,
                'incentive_type' => $terms->incentive_type,
                'incentive_value' => (float) $terms->incentive_value,
                'incentive_target' => (float) $terms->incentive_target,
                'period_sales' => $calc['period_sales'],
                'base_lines' => $calc['base_lines'],
                'penalties_requested' => $calc['deductions_requested'],
            ],
        ])->save();

        $payroll->items()->delete();

        foreach ($calc['base_lines'] as $line) {
            $span = $line['days'] === Carbon::parse($calc['period_start'])->daysInMonth ? 'full month' : "{$line['from']} to {$line['to']}, {$line['days']} days";
            $this->item($payroll, 'base_salary', 'Base salary ('.Money::format($line['monthly'])." / month, {$span})", $line['amount']);
        }

        $sold = array_sum(array_column($calc['commission_lines'], 'amount'));
        if ($calc['commission_lines'] !== []) {
            $this->item($payroll, 'commission', count($calc['commission_lines']).' sale(s) @ '.rtrim(rtrim(number_format((float) $terms->commission_rate, 2), '0'), '.').'% commission', round($sold, 2), [
                'sales' => array_map(fn (array $l) => array_intersect_key($l, array_flip(['invoice', 'date', 'description', 'base', 'amount'])), $calc['commission_lines']),
            ]);
        }

        if ($calc['clawbacks'] !== []) {
            $this->item($payroll, 'clawback', 'Commission taken back on '.count($calc['clawbacks']).' refunded / voided sale(s)', round(abs((float) array_sum(array_column($calc['clawbacks'], 'amount'))), 2), [
                'sales' => array_map(fn (array $l) => array_intersect_key($l, array_flip(['invoice', 'date', 'description', 'amount'])), $calc['clawbacks']),
            ]);
        }

        if ($calc['incentive_amount'] > 0) {
            $this->item($payroll, 'incentive', 'Incentive — sales '.Money::format($calc['period_sales']).($terms->incentive_target > 0 ? ' against a target of '.Money::format($terms->incentive_target) : ''), $calc['incentive_amount']);
        }

        foreach ($calc['adjustments'] as $adjustment) {
            $earning = $adjustment->kind === AdjustmentKind::Earning;
            $this->item($payroll, $earning ? 'earning' : 'deduction', ucfirst(str_replace('_', ' ', $adjustment->category)).($adjustment->reason ? " — {$adjustment->reason}" : ''), (float) $adjustment->amount);
        }

        foreach ($calc['recoveries'] as $recovery) {
            /** @var SalaryAdvance $advance */
            $advance = $recovery['advance'];
            $this->recover($payroll, $advance, $recovery['amount']);
        }

        foreach (array_merge($calc['commission_lines'], $calc['clawbacks']) as $line) {
            CommissionEntry::query()->create([
                'payroll_id' => $payroll->getKey(),
                'staff_id' => $payroll->staff_id,
                'invoice_item_id' => $line['item_id'],
                'kind' => $line['amount'] < 0 ? CommissionEntry::CLAWBACK : CommissionEntry::COMMISSION,
                'base_amount' => $line['base'],
                'rate' => $line['rate'],
                'amount' => $line['amount'],
            ]);
        }

        $calc['adjustments']->each->update(['payroll_id' => $payroll->getKey()]);

        return $payroll->refresh();
    }

    /** @param  array<string, mixed>|null  $meta */
    private function item(Payroll $payroll, string $type, string $description, float $amount, ?array $meta = null): void
    {
        $payroll->items()->create(['type' => $type, 'description' => $description, 'amount' => $amount, 'meta' => $meta]);
    }

    private function recover(Payroll $payroll, SalaryAdvance $advance, float $amount): void
    {
        // Take it only if that much is still owed — two payrolls can't both collect the same rupee.
        $taken = SalaryAdvance::query()->whereKey($advance->getKey())
            ->where('status', SalaryAdvance::ACTIVE)
            ->whereRaw('amount - recovered_amount >= CAST(? AS DECIMAL(12,2))', [number_format($amount, 2, '.', '')])
            ->update(['recovered_amount' => DB::raw('recovered_amount + '.number_format($amount, 2, '.', ''))]);

        if ($taken === 0) {
            throw ValidationException::withMessages(['payroll' => ['An advance was just recovered by another payroll — refresh and try again.']]);
        }

        SalaryAdvance::query()->whereKey($advance->getKey())->whereColumn('recovered_amount', '>=', 'amount')->update(['status' => SalaryAdvance::SETTLED]);

        PayrollAdvanceRecovery::query()->create(['payroll_id' => $payroll->getKey(), 'salary_advance_id' => $advance->getKey(), 'amount' => $amount]);
        $this->item($payroll, 'advance_recovery', 'Advance recovery — '.Money::format($advance->amount).' advance of '.$advance->issued_on->format('d M Y'), $amount);
    }

    /** Hands back everything a payroll was holding so the month can be generated again (or stay voided with no claims). */
    private function release(Payroll $payroll): void
    {
        CommissionEntry::query()->where('payroll_id', $payroll->getKey())->delete();

        foreach (PayrollAdvanceRecovery::query()->where('payroll_id', $payroll->getKey())->get() as $recovery) {
            SalaryAdvance::query()->whereKey($recovery->salary_advance_id)
                ->update(['recovered_amount' => DB::raw('recovered_amount - '.number_format((float) $recovery->amount, 2, '.', ''))]);
            SalaryAdvance::query()->whereKey($recovery->salary_advance_id)->where('status', SalaryAdvance::SETTLED)
                ->whereColumn('recovered_amount', '<', 'amount')->update(['status' => SalaryAdvance::ACTIVE]);
        }
        PayrollAdvanceRecovery::query()->where('payroll_id', $payroll->getKey())->delete();

        PayrollAdjustment::query()->where('payroll_id', $payroll->getKey())->update(['payroll_id' => null]);
    }
}
