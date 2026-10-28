<?php

declare(strict_types=1);

namespace App\Services\Payroll;

use App\Enums\ExpenseCategory;
use App\Enums\PayrollPaymentMethod;
use App\Models\Expense;
use App\Models\SalaryAdvance;
use App\Models\Staff;
use App\Models\User;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Support\Money;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Advances / loans. The cash leaves when the advance is issued, so that is
 * when the Expense is booked; payroll then pays the staff member LESS (the
 * recovery), which is why the later salary payment is not a second expense
 * for the same money.
 */
final class SalaryAdvanceService
{
    public function __construct(private readonly ActivityLogServiceInterface $activityLog) {}

    /** @param  array{staff_uuid?: string, status?: string}  $filters */
    public function list(array $filters, int $perPage = 15): LengthAwarePaginator
    {
        return SalaryAdvance::query()->with('staff:id,uuid,name,designation,branch_id')
            ->when($filters['staff_uuid'] ?? null, fn ($q, $uuid) => $q->whereHas('staff', fn ($s) => $s->where('uuid', $uuid)))
            ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
            ->orderByDesc('issued_on')->orderByDesc('id')
            ->paginate($perPage);
    }

    public function find(string $uuid): SalaryAdvance
    {
        return SalaryAdvance::query()->with('staff')->where('uuid', $uuid)->first()
            ?? throw (new ModelNotFoundException)->setModel(SalaryAdvance::class, [$uuid]);
    }

    /** @param  array{amount: float|int|string, installment_amount?: float|int|string|null, issued_on: string, payment_method: string, reason?: ?string}  $data */
    public function issue(Staff $staff, array $data, ?User $actor): SalaryAdvance
    {
        $amount = round((float) $data['amount'], 2);
        $installment = isset($data['installment_amount']) && $data['installment_amount'] !== '' ? round((float) $data['installment_amount'], 2) : null;

        if ($installment !== null && $installment > $amount) {
            throw ValidationException::withMessages(['installment_amount' => ['The monthly recovery cannot be more than the advance itself.']]);
        }

        $method = PayrollPaymentMethod::from($data['payment_method']);

        $advance = DB::transaction(function () use ($staff, $data, $amount, $installment, $method, $actor): SalaryAdvance {
            $expense = Expense::query()->create([
                'branch_id' => $staff->branch_id,
                'title' => "Salary advance — {$staff->name}",
                'category' => ExpenseCategory::Salaries,
                'amount' => $amount,
                'date' => $data['issued_on'],
                'payment_method' => $method->toExpenseMethod(),
                'description' => trim("Advance given by {$method->label()}".(($data['reason'] ?? null) ? " · {$data['reason']}" : '')),
                'created_by' => $actor?->getKey(),
            ]);

            return SalaryAdvance::query()->create([
                'branch_id' => $staff->branch_id,
                'staff_id' => $staff->getKey(),
                'amount' => $amount,
                'installment_amount' => $installment,
                'issued_on' => $data['issued_on'],
                'payment_method' => $method->value,
                'reason' => $data['reason'] ?? null,
                'status' => SalaryAdvance::ACTIVE,
                'expense_id' => $expense->getKey(),
                'created_by' => $actor?->getKey(),
            ]);
        });

        $this->activityLog->log($actor, 'advance.issued', Money::format($amount)." advance given to {$staff->name}", $advance);

        return $advance->load('staff');
    }

    /** Withdraws an advance that has not been recovered from at all (a mistake); the cash entry is trashed with it. */
    public function cancel(SalaryAdvance $advance, ?string $reason, ?User $actor): SalaryAdvance
    {
        DB::transaction(function () use ($advance, $actor): void {
            $changed = SalaryAdvance::query()->whereKey($advance->getKey())
                ->where('status', SalaryAdvance::ACTIVE)->where('recovered_amount', '<=', 0)
                ->update(['status' => SalaryAdvance::CANCELLED, 'cancelled_by' => $actor?->getKey(), 'cancelled_at' => now()]);

            if ($changed === 0) {
                throw ValidationException::withMessages(['advance' => ['Only an advance that has not been recovered from yet can be cancelled.']]);
            }

            Expense::query()->whereKey($advance->expense_id)->get()->each->delete();
        });

        $this->activityLog->log($actor, 'advance.cancelled', Money::format($advance->amount)." advance to {$advance->staff->name} cancelled".($reason ? ": {$reason}" : ''), $advance);

        return $advance->fresh('staff');
    }

    /** What a staff member still owes. */
    public function outstandingFor(Staff $staff): float
    {
        return round((float) SalaryAdvance::query()->where('staff_id', $staff->getKey())->where('status', SalaryAdvance::ACTIVE)
            ->sum(DB::raw('amount - recovered_amount')), 2);
    }
}
