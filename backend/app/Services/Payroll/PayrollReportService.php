<?php

declare(strict_types=1);

namespace App\Services\Payroll;

use App\Enums\PayrollStatus;
use App\Models\Payroll;
use App\Models\SalaryAdvance;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Payroll reporting for a span of months (voided payrolls are left out —
 * they are on record but were never owed). "Payroll expense" is what has
 * actually been paid out, the same number the expense ledger holds under
 * Salaries; "remaining" counts only approved payrolls, the ones the salon
 * actually owes.
 */
final class PayrollReportService
{
    /**
     * @param  array{from?: string, to?: string, staff_uuid?: string, payment_status?: string, status?: string}  $filters
     * @return array{summary: array<string, float|int>, rows: list<array<string, mixed>>, advances: array<string, float|int>, filters: array<string, mixed>}
     */
    public function build(array $filters): array
    {
        $from = $filters['from'] ?? Carbon::now(config('app.timezone'))->format('Y-m');
        $to = $filters['to'] ?? $from;

        $payrolls = Payroll::query()->with('staff:id,uuid,name,designation,branch_id')
            ->where('status', '!=', PayrollStatus::Voided->value)
            ->where('period', '>=', $from)->where('period', '<=', $to)
            ->when($filters['staff_uuid'] ?? null, fn ($q, $uuid) => $q->whereHas('staff', fn ($s) => $s->where('uuid', $uuid)))
            ->when($filters['payment_status'] ?? null, fn ($q, $status) => $q->where('payment_status', $status))
            ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
            ->orderBy('period')->orderBy('id')->get();

        $sum = fn (string $column): float => round((float) $payrolls->sum(fn (Payroll $p) => (float) $p->{$column}), 2);
        $approved = $payrolls->where('status', PayrollStatus::Approved);

        $summary = [
            'payrolls' => $payrolls->count(),
            'staff_count' => $payrolls->pluck('staff_id')->unique()->count(),
            'fixed_salary' => $sum('base_amount'),
            'commission' => $sum('commission_amount'),
            'incentives' => $sum('incentive_amount'),
            'other_earnings' => $sum('other_earnings'),
            'gross' => $sum('gross_amount'),
            'advance_recovery' => $sum('advance_recovery'),
            'other_deductions' => $sum('other_deductions'),
            'total_deductions' => $sum('total_deductions'),
            'net_payable' => $sum('net_payable'),
            'paid' => $sum('paid_amount'),
            'remaining' => round((float) $approved->sum(fn (Payroll $p) => $p->remaining()), 2),
            'paid_count' => $payrolls->where('payment_status.value', 'paid')->count(),
            'partial_count' => $payrolls->where('payment_status.value', 'partially_paid')->count(),
            'unpaid_count' => $payrolls->where('payment_status.value', 'unpaid')->count(),
            'total_payroll_expense' => $sum('paid_amount'),
        ];

        $rows = $payrolls->map(fn (Payroll $p) => [
            'uuid' => $p->uuid,
            'period' => $p->period,
            'staff_code' => strtoupper(substr($p->staff->uuid, 0, 8)),
            'staff_name' => $p->staff->name,
            'designation' => $p->staff->designation,
            'salary_type' => $p->salary_type->label(),
            'base' => (float) $p->base_amount,
            'commission' => (float) $p->commission_amount,
            'incentive' => (float) $p->incentive_amount,
            'other_earnings' => (float) $p->other_earnings,
            'gross' => (float) $p->gross_amount,
            'advance_recovery' => (float) $p->advance_recovery,
            'other_deductions' => (float) $p->other_deductions,
            'deductions' => (float) $p->total_deductions,
            'net' => (float) $p->net_payable,
            'paid' => (float) $p->paid_amount,
            'remaining' => $p->status === PayrollStatus::Approved ? $p->remaining() : (float) $p->net_payable - (float) $p->paid_amount,
            'status' => $p->status->label(),
            'payment_status' => $p->payment_status->label(),
        ])->all();

        $fromDate = Carbon::createFromFormat('Y-m-d', $from.'-01')->startOfMonth()->toDateString();
        $toDate = Carbon::createFromFormat('Y-m-d', $to.'-01')->endOfMonth()->toDateString();
        $advanceQuery = fn () => SalaryAdvance::query()->where('status', '!=', SalaryAdvance::CANCELLED)
            ->when($filters['staff_uuid'] ?? null, fn ($q, $uuid) => $q->whereHas('staff', fn ($s) => $s->where('uuid', $uuid)));

        $advances = [
            'issued' => round((float) $advanceQuery()->whereBetween('issued_on', [$fromDate, $toDate])->sum('amount'), 2),
            'recovered' => round((float) $payrolls->sum(fn (Payroll $p) => (float) $p->advance_recovery), 2),
            'outstanding' => round((float) $advanceQuery()->where('status', SalaryAdvance::ACTIVE)->sum(DB::raw('amount - recovered_amount')), 2),
        ];

        return ['summary' => $summary, 'rows' => $rows, 'advances' => $advances, 'filters' => ['from' => $from, 'to' => $to]];
    }

    /**
     * Flat headers + rows for ExportService (CSV / Excel / PDF).
     *
     * @param  array{summary: array<string, float|int>, rows: list<array<string, mixed>>}  $report
     * @return array{0: list<string>, 1: list<list<scalar>>}
     */
    public function table(array $report): array
    {
        $headers = ['Month', 'Staff ID', 'Staff', 'Designation', 'Salary type', 'Base salary', 'Commission', 'Incentive', 'Other earnings', 'Gross', 'Advance recovery', 'Other deductions', 'Net payable', 'Paid', 'Remaining', 'Approval', 'Payment'];

        $rows = array_map(fn (array $r) => [
            $r['period'], $r['staff_code'], $r['staff_name'], $r['designation'], $r['salary_type'],
            $r['base'], $r['commission'], $r['incentive'], $r['other_earnings'], $r['gross'],
            $r['advance_recovery'], $r['other_deductions'], $r['net'], $r['paid'], $r['remaining'], $r['status'], $r['payment_status'],
        ], $report['rows']);

        $s = $report['summary'];
        $rows[] = ['TOTAL', '', '', '', '', $s['fixed_salary'], $s['commission'], $s['incentives'], $s['other_earnings'], $s['gross'], $s['advance_recovery'], $s['other_deductions'], $s['net_payable'], $s['paid'], $s['remaining'], '', ''];

        return [$headers, $rows];
    }
}
