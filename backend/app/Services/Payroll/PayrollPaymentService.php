<?php

declare(strict_types=1);

namespace App\Services\Payroll;

use App\Enums\ExpenseCategory;
use App\Enums\PayrollPaymentMethod;
use App\Enums\PayrollPaymentStatus;
use App\Enums\PayrollStatus;
use App\Models\Expense;
use App\Models\Payroll;
use App\Models\PayrollPayment;
use App\Models\User;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use App\Support\DatabaseConflicts;
use App\Support\Money;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Money going out for an approved payroll, in as many instalments as needed.
 *
 * Each payment is its own row and writes exactly one Expense ("salaries"), so
 * the finance dashboards and reports pick salary spending up with no extra
 * wiring and nothing is counted twice: the payroll itself is never an
 * expense, only the cash that actually leaves. Reversing a payment keeps the
 * row (status "reversed", who/why) and trashes its expense.
 */
final class PayrollPaymentService
{
    private const string RECEIPT_DIRECTORY = 'payroll/receipts';

    public function __construct(
        private readonly FileUploadServiceInterface $fileUpload,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function find(string $uuid): PayrollPayment
    {
        return PayrollPayment::query()->with(['payroll', 'staff'])->where('uuid', $uuid)->first()
            ?? throw (new ModelNotFoundException)->setModel(PayrollPayment::class, [$uuid]);
    }

    /** @param  array{amount: float|int|string, method: string, paid_on: string, reference?: ?string, notes?: ?string}  $data */
    public function record(Payroll $payroll, array $data, ?UploadedFile $receipt, ?User $actor): PayrollPayment
    {
        $amount = round((float) $data['amount'], 2);
        $method = PayrollPaymentMethod::from($data['method']);
        $path = $receipt ? $this->fileUpload->uploadFile($receipt, self::RECEIPT_DIRECTORY) : null;

        try {
            $payment = DatabaseConflicts::retry(fn () => DB::transaction(function () use ($payroll, $amount, $method, $data, $path, $actor): PayrollPayment {
                // The guard and the increment are one statement: two clerks paying at once can't both squeeze through.
                $applied = Payroll::query()->whereKey($payroll->getKey())
                    ->where('status', PayrollStatus::Approved->value)
                    ->whereRaw('net_payable - paid_amount >= CAST(? AS DECIMAL(12,2))', [number_format($amount, 2, '.', '')])
                    ->update(['paid_amount' => DB::raw('paid_amount + '.number_format($amount, 2, '.', ''))]);

                if ($applied === 0) {
                    $current = $payroll->fresh();
                    throw ValidationException::withMessages(['amount' => [
                        $current->status !== PayrollStatus::Approved
                            ? 'Only an approved payroll can be paid.'
                            : 'That is more than is still owed — remaining '.Money::format($current->remaining()).'.',
                    ]]);
                }

                $fresh = $payroll->fresh();
                $fresh->update(['payment_status' => PayrollPaymentStatus::for((float) $fresh->net_payable, (float) $fresh->paid_amount)]);

                $expense = Expense::query()->create([
                    'branch_id' => $fresh->branch_id,
                    'title' => "Salary — {$fresh->staff->name} ({$fresh->period})",
                    'category' => ExpenseCategory::Salaries,
                    'amount' => $amount,
                    'date' => $data['paid_on'],
                    'payment_method' => $method->toExpenseMethod(),
                    'description' => trim("{$method->label()} payment".(($data['reference'] ?? null) ? " · ref {$data['reference']}" : '').(($data['notes'] ?? null) ? " · {$data['notes']}" : '')),
                    'receipt_path' => $path,
                    'created_by' => $actor?->getKey(),
                ]);

                return PayrollPayment::query()->create([
                    'branch_id' => $fresh->branch_id,
                    'payroll_id' => $fresh->getKey(),
                    'staff_id' => $fresh->staff_id,
                    'amount' => $amount,
                    'method' => $method,
                    'paid_on' => $data['paid_on'],
                    'reference' => $data['reference'] ?? null,
                    'notes' => $data['notes'] ?? null,
                    'receipt_path' => $path,
                    'status' => PayrollPayment::POSTED,
                    'expense_id' => $expense->getKey(),
                    'created_by' => $actor?->getKey(),
                ]);
            }));
        } catch (Throwable $e) {
            $this->fileUpload->delete($path);
            throw $e;
        }

        $this->activityLog->log($actor, 'payroll.payment_recorded', Money::format($amount)." paid to {$payroll->staff->name} for {$payroll->period} by {$method->label()}", $payment);

        return $payment->load(['payroll', 'staff', 'createdBy:id,name']);
    }

    public function reverse(PayrollPayment $payment, string $reason, ?User $actor): PayrollPayment
    {
        DatabaseConflicts::retry(fn () => DB::transaction(function () use ($payment, $reason, $actor): void {
            $flipped = PayrollPayment::query()->whereKey($payment->getKey())->where('status', PayrollPayment::POSTED)
                ->update(['status' => PayrollPayment::REVERSED, 'reversed_by' => $actor?->getKey(), 'reversed_at' => now(), 'reverse_reason' => $reason]);

            if ($flipped === 0) {
                throw ValidationException::withMessages(['payment' => ['This payment has already been reversed.']]);
            }

            Payroll::query()->whereKey($payment->payroll_id)
                ->update(['paid_amount' => DB::raw('paid_amount - '.number_format((float) $payment->amount, 2, '.', ''))]);

            $payroll = Payroll::query()->findOrFail($payment->payroll_id);
            $payroll->update(['payment_status' => PayrollPaymentStatus::for((float) $payroll->net_payable, (float) $payroll->paid_amount)]);

            Expense::query()->whereKey($payment->expense_id)->get()->each->delete();
        }));

        $this->activityLog->log($actor, 'payroll.payment_reversed', Money::format($payment->amount)." payment to {$payment->staff->name} reversed: {$reason}", $payment);

        return $payment->fresh(['payroll', 'staff', 'createdBy:id,name']);
    }
}
