<?php

declare(strict_types=1);

namespace App\Services\Payroll;

use App\Enums\AdjustmentKind;
use App\Enums\CommissionBasis;
use App\Models\CommissionEntry;
use App\Models\InvoiceItem;
use App\Models\PayrollAdjustment;
use App\Models\SalaryAdvance;
use App\Models\Staff;
use App\Models\StaffSalaryProfile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Works out one staff member's pay for one month — and writes nothing. The
 * payroll service persists what this returns, so the numbers on screen
 * (preview) and the numbers saved (generate) can never disagree.
 *
 * Rules, all of them visible in the returned "terms" snapshot:
 *  - Base salary follows the effective-dated profile, day by day, so a raise
 *    part-way through the month pays each rate for the days it applied.
 *  - Commission/incentive use the terms in force at month end.
 *  - A sale earns commission only when its invoice is fully PAID and not
 *    voided/refunded/cancelled, and only once ever (commission_entries is
 *    unique per invoice line). A sale that wasn't payable yet is picked up
 *    by a later payroll; a sale refunded after being paid out is clawed
 *    back as a negative line in the next payroll.
 *  - The invoice-level discount is spread over its lines, so commission is
 *    on what the customer actually paid for that line.
 *  - Advances are recovered oldest first, never more than is owed and never
 *    more than the pay left after other deductions.
 */
final class PayrollCalculator
{
    /**
     * @param  int|null  $ownPayrollId  the draft being recalculated — its own claims/adjustments count as free
     * @return array<string, mixed>
     */
    public function calculate(Staff $staff, string $period, ?int $ownPayrollId = null): array
    {
        $start = Carbon::createFromFormat('Y-m-d', $period.'-01')->startOfDay();
        $end = $start->copy()->endOfMonth()->startOfDay();

        $profiles = StaffSalaryProfile::query()->where('staff_id', $staff->getKey())
            ->whereDate('effective_from', '<=', $end->toDateString())
            ->orderBy('effective_from')->get();
        $terms = $profiles->last();

        $baseLines = $this->baseLines($profiles, $start, $end);
        $base = round((float) array_sum(array_column($baseLines, 'amount')), 2);

        $commissionLines = [];
        $commission = 0.0;
        $clawbacks = [];
        if ($terms?->salary_type->paysCommission() && (float) $terms->commission_rate > 0) {
            $commissionLines = $this->commissionLines($staff, $terms, $profiles->first(), $end, $ownPayrollId);
            $clawbacks = $this->clawbacks($staff, $ownPayrollId);
            $commission = round((float) array_sum(array_column($commissionLines, 'amount')) + (float) array_sum(array_column($clawbacks, 'amount')), 2);
        }

        $sales = $this->periodSales($staff, $start, $end);
        $incentive = 0.0;
        if ($terms?->salary_type->paysIncentive()) {
            $incentive = $this->incentive($terms, $sales);
        }

        $adjustments = PayrollAdjustment::query()->where('staff_id', $staff->getKey())->where('period', $period)
            ->where(fn ($q) => $q->whereNull('payroll_id')->when($ownPayrollId, fn ($w) => $w->orWhere('payroll_id', $ownPayrollId)))
            ->orderBy('id')->get();
        $earnings = round((float) $adjustments->where('kind', AdjustmentKind::Earning)->sum('amount'), 2);
        $deductions = round((float) $adjustments->where('kind', AdjustmentKind::Deduction)->sum('amount'), 2);

        $gross = round($base + $commission + $incentive + $earnings, 2);
        // Never let a month's pay go below zero because of penalties alone.
        $deductionsApplied = round(min($deductions, max(0.0, $gross)), 2);

        $recoveries = $this->advanceRecoveries($staff, $end, max(0.0, $gross - $deductionsApplied));
        $recovery = round((float) array_sum(array_column($recoveries, 'amount')), 2);

        $net = round(max(0.0, $gross - $deductionsApplied - $recovery), 2);

        return [
            'period' => $period,
            'period_start' => $start->toDateString(),
            'period_end' => $end->toDateString(),
            'terms' => $terms,
            'salary_type' => $terms?->salary_type,
            'base_lines' => $baseLines,
            'base_amount' => $base,
            'commission_lines' => $commissionLines,
            'clawbacks' => $clawbacks,
            'commission_amount' => $commission,
            'period_sales' => $sales,
            'incentive_amount' => $incentive,
            'adjustments' => $adjustments,
            'other_earnings' => $earnings,
            'other_deductions' => $deductionsApplied,
            'deductions_requested' => $deductions,
            'gross_amount' => $gross,
            'recoveries' => $recoveries,
            'advance_recovery' => $recovery,
            'total_deductions' => round($deductionsApplied + $recovery, 2),
            'net_payable' => $net,
        ];
    }

    /**
     * @param  Collection<int, StaffSalaryProfile>  $profiles  ordered by effective_from
     * @return list<array{from: string, to: string, days: int, monthly: float, amount: float}>
     */
    private function baseLines(Collection $profiles, Carbon $start, Carbon $end): array
    {
        $daysInMonth = $start->daysInMonth;
        $segments = [];

        for ($day = $start->copy(); $day->lte($end); $day->addDay()) {
            $profile = $profiles->last(fn (StaffSalaryProfile $p) => $p->effective_from->lte($day));
            if (! $profile || ! $profile->salary_type->paysBase() || (float) $profile->base_salary <= 0) {
                continue;
            }

            $last = count($segments) - 1;
            if ($last >= 0 && $segments[$last]['profile'] === $profile->getKey() && $segments[$last]['to'] === $day->copy()->subDay()->toDateString()) {
                $segments[$last]['to'] = $day->toDateString();
                $segments[$last]['days']++;
            } else {
                $segments[] = ['profile' => $profile->getKey(), 'from' => $day->toDateString(), 'to' => $day->toDateString(), 'days' => 1, 'monthly' => (float) $profile->base_salary];
            }
        }

        return array_map(fn (array $s) => [
            'from' => $s['from'], 'to' => $s['to'], 'days' => $s['days'], 'monthly' => $s['monthly'],
            'amount' => round($s['monthly'] * $s['days'] / $daysInMonth, 2),
        ], $segments);
    }

    /**
     * Net value of one invoice line: its amount less its share of the invoice discount.
     */
    private function netValueSql(): string
    {
        return 'CASE WHEN invoices.subtotal > 0 THEN invoice_items.amount * (invoices.subtotal - invoices.discount_amount) / invoices.subtotal ELSE invoice_items.amount END';
    }

    /** Paid, live invoice lines served by this staff member. */
    private function paidLines(Staff $staff)
    {
        return InvoiceItem::query()
            ->join('invoices', 'invoices.id', '=', 'invoice_items.invoice_id')
            ->where('invoices.staff_id', $staff->getKey())
            ->where('invoices.payment_status', 'paid')
            ->whereNull('invoices.voided_at')
            ->whereNull('invoices.deleted_at');
    }

    /**
     * @return list<array{item_id: int, invoice: string, date: string, description: string, base: float, rate: float, amount: float}>
     */
    private function commissionLines(Staff $staff, StaffSalaryProfile $terms, ?StaffSalaryProfile $first, Carbon $end, ?int $ownPayrollId): array
    {
        $query = $this->paidLines($staff)
            ->whereDate('invoices.issue_date', '<=', $end->toDateString())
            // Never sweep up sales from before the staff member's pay terms began.
            ->when($first, fn ($q) => $q->whereDate('invoices.issue_date', '>=', $first->effective_from->toDateString()))
            ->whereNotExists(function ($sub) use ($ownPayrollId) {
                $sub->select(DB::raw(1))->from('commission_entries')
                    ->whereColumn('commission_entries.invoice_item_id', 'invoice_items.id')
                    ->where('commission_entries.kind', CommissionEntry::COMMISSION)
                    ->when($ownPayrollId, fn ($w) => $w->where('commission_entries.payroll_id', '!=', $ownPayrollId));
            });

        $basis = $terms->commission_basis;
        match ($basis) {
            CommissionBasis::Services => $query->whereNotNull('invoice_items.service_id'),
            CommissionBasis::SelectedServices => $query->whereIn('invoice_items.service_id', $terms->services()->pluck('services.id')->all() ?: [0]),
            CommissionBasis::ProductSales => $query->whereNotNull('invoice_items.product_id'),
            default => $query->where(fn ($w) => $w->whereNotNull('invoice_items.service_id')->orWhereNotNull('invoice_items.product_id')),
        };

        $rate = (float) $terms->commission_rate;

        return $query->orderBy('invoices.issue_date')->orderBy('invoice_items.id')
            ->get(['invoice_items.id as item_id', 'invoices.invoice_number as invoice', 'invoices.issue_date as date', 'invoice_items.description', DB::raw($this->netValueSql().' as net')])
            ->map(function ($row) use ($rate) {
                $net = round((float) $row->net, 2);

                return [
                    'item_id' => (int) $row->item_id,
                    'invoice' => (string) $row->invoice,
                    'date' => substr((string) $row->date, 0, 10),
                    'description' => (string) $row->description,
                    'base' => $net,
                    'rate' => $rate,
                    'amount' => round($net * $rate / 100, 2),
                ];
            })->filter(fn (array $line) => $line['amount'] > 0)->values()->all();
    }

    /**
     * Commission already paid out on a sale that has since been voided, refunded or cancelled: take it back.
     *
     * @return list<array{item_id: int, invoice: string, date: string, description: string, base: float, rate: float, amount: float}>
     */
    private function clawbacks(Staff $staff, ?int $ownPayrollId): array
    {
        return CommissionEntry::query()
            ->join('payrolls', 'payrolls.id', '=', 'commission_entries.payroll_id')
            ->join('invoice_items', 'invoice_items.id', '=', 'commission_entries.invoice_item_id')
            ->join('invoices', 'invoices.id', '=', 'invoice_items.invoice_id')
            ->where('commission_entries.staff_id', $staff->getKey())
            ->where('commission_entries.kind', CommissionEntry::COMMISSION)
            ->where('payrolls.status', '!=', 'voided')
            ->when($ownPayrollId, fn ($q) => $q->where('commission_entries.payroll_id', '!=', $ownPayrollId))
            ->where(fn ($q) => $q->where('invoices.payment_status', '!=', 'paid')->orWhereNotNull('invoices.voided_at'))
            ->whereNotExists(function ($sub) {
                $sub->select(DB::raw(1))->from('commission_entries as c2')
                    ->whereColumn('c2.invoice_item_id', 'commission_entries.invoice_item_id')
                    ->where('c2.kind', CommissionEntry::CLAWBACK);
            })
            ->orderBy('commission_entries.id')
            ->get(['commission_entries.invoice_item_id as item_id', 'invoices.invoice_number as invoice', 'invoices.issue_date as date', 'invoice_items.description', 'commission_entries.base_amount as base', 'commission_entries.rate', 'commission_entries.amount as paid'])
            ->map(fn ($row) => [
                'item_id' => (int) $row->item_id,
                'invoice' => (string) $row->invoice,
                'date' => substr((string) $row->date, 0, 10),
                'description' => (string) $row->description,
                'base' => round((float) $row->base, 2),
                'rate' => (float) $row->rate,
                'amount' => -round((float) $row->paid, 2),
            ])->all();
    }

    /** What the staff member sold this month (services + products, paid, net of discounts) — the incentive yardstick. */
    private function periodSales(Staff $staff, Carbon $start, Carbon $end): float
    {
        $total = $this->paidLines($staff)
            ->whereDate('invoices.issue_date', '>=', $start->toDateString())
            ->whereDate('invoices.issue_date', '<=', $end->toDateString())
            ->where(fn ($w) => $w->whereNotNull('invoice_items.service_id')->orWhereNotNull('invoice_items.product_id'))
            ->sum(DB::raw($this->netValueSql()));

        return round((float) $total, 2);
    }

    private function incentive(StaffSalaryProfile $terms, float $sales): float
    {
        $target = (float) $terms->incentive_target;
        $value = (float) $terms->incentive_value;

        if ($value <= 0 || $terms->incentive_type === null) {
            return 0.0;
        }

        if ($terms->incentive_type === 'fixed') {
            return $sales >= $target && ($target > 0 || $sales > 0) ? round($value, 2) : 0.0;
        }

        // Percentage: only on what was sold above the target.
        return round(max(0.0, $sales - $target) * $value / 100, 2);
    }

    /**
     * @return list<array{advance: SalaryAdvance, amount: float}>
     */
    private function advanceRecoveries(Staff $staff, Carbon $end, float $available): array
    {
        $out = [];

        $advances = SalaryAdvance::query()->where('staff_id', $staff->getKey())
            ->where('status', SalaryAdvance::ACTIVE)
            ->whereDate('issued_on', '<=', $end->toDateString())
            ->orderBy('issued_on')->orderBy('id')->get();

        foreach ($advances as $advance) {
            $owed = $advance->outstanding();
            $take = round(min($owed, $advance->installment_amount !== null ? (float) $advance->installment_amount : $owed, $available), 2);
            if ($take <= 0) {
                continue;
            }
            $available = round($available - $take, 2);
            $out[] = ['advance' => $advance, 'amount' => $take];
        }

        return $out;
    }
}
