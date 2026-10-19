<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\PaymentMethod;
use App\Enums\PaymentTransactionStatus;
use App\Models\CashSession;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\User;
use App\Repositories\Interfaces\PaymentRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\CashRegisterServiceInterface;
use App\Services\Interfaces\InvoiceServiceInterface;
use App\Services\Interfaces\PaymentServiceInterface;
use App\Support\Money;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Every write here locks the parent Invoice row first (see record()) so two
 * concurrent payments against the same invoice can't both pass the
 * "doesn't exceed the remaining balance" check — same race-condition
 * reasoning as AppointmentService::book()'s staff-row lock in Module 13.
 */
final class PaymentService implements PaymentServiceInterface
{
    public function __construct(
        private readonly PaymentRepositoryInterface $repository,
        private readonly InvoiceServiceInterface $invoices,
        private readonly ActivityLogServiceInterface $activityLog,
        private readonly CashRegisterServiceInterface $cashRegister,
    ) {}

    public function list(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginate($perPage);
    }

    public function find(string $uuid): Payment
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Payment::class, [$uuid]);
    }

    public function forInvoice(string $invoiceUuid): Collection
    {
        $invoice = Invoice::query()->where('uuid', $invoiceUuid)->firstOrFail();

        return $this->repository->forInvoice($invoice->getKey());
    }

    public function record(array $data, ?User $actor): Payment
    {
        $payment = DB::transaction(function () use ($data, $actor): Payment {
            /** @var Invoice $invoice */
            $invoice = Invoice::query()->where('uuid', $data['invoice_uuid'])->lockForUpdate()->first()
                ?? throw (new ModelNotFoundException)->setModel(Invoice::class, [$data['invoice_uuid']]);

            if ($invoice->isVoided()) {
                throw ValidationException::withMessages(['invoice_uuid' => ["Invoice {$invoice->invoice_number} is void — it can't take payments."]]);
            }

            $amount = round((float) $data['amount'], 2);
            if ($amount <= 0) {
                throw ValidationException::withMessages(['amount' => ['The amount must be greater than zero.']]);
            }

            $alreadyPaid = $this->repository->totalPaidForInvoice($invoice->getKey());
            $remaining = round((float) $invoice->total - $alreadyPaid, 2);

            if ($amount > $remaining) {
                throw ValidationException::withMessages([
                    'amount' => ['This payment ('.Money::format($amount).') would exceed the remaining balance ('.Money::format($remaining).').'],
                ]);
            }

            /** @var Payment $payment */
            $payment = Payment::query()->create([
                // A payment always belongs to its invoice's branch.
                'branch_id' => $invoice->branch_id,
                'invoice_id' => $invoice->getKey(),
                'customer_id' => $invoice->customer_id,
                'amount' => $amount,
                'method' => $data['method'],
                'reference' => $data['reference'] ?? null,
                'paid_at' => $data['paid_at'] ?? now()->toDateString(),
                'received_at' => $data['received_at'] ?? now(),
                'cash_session_id' => $data['cash_session_id'] ?? null,
                'client_uuid' => $data['client_uuid'] ?? null,
                'status' => PaymentTransactionStatus::Completed->value,
                'notes' => $data['notes'] ?? null,
                'created_by' => $actor?->id,
            ]);

            $this->invoices->recalculateBalance($invoice->uuid);

            return $payment;
        });

        $this->activityLog->log($actor, 'payment.recorded', 'Payment of '.Money::format((float) $payment->amount).' recorded', $payment);

        return $this->find($payment->uuid);
    }

    public function refund(string $uuid, ?User $actor, ?CashSession $drawer = null): Payment
    {
        $payment = DB::transaction(function () use ($uuid, $drawer): Payment {
            /** @var Payment $payment */
            $payment = Payment::query()->where('uuid', $uuid)->lockForUpdate()->first()
                ?? throw (new ModelNotFoundException)->setModel(Payment::class, [$uuid]);

            if ($payment->status === PaymentTransactionStatus::Refunded) {
                throw ValidationException::withMessages(['status' => ['This payment has already been refunded.']]);
            }

            // When, and — for cash — out of which open drawer it was paid.
            $drawer = $drawer && $payment->method === PaymentMethod::Cash ? $this->cashRegister->admit($drawer, null) : null;
            $payment->update([
                'status' => PaymentTransactionStatus::Refunded->value,
                'refunded_at' => now(),
                'refund_cash_session_id' => $drawer?->getKey(),
            ]);

            $invoice = Invoice::query()->findOrFail($payment->invoice_id);
            $this->invoices->recalculateBalance($invoice->uuid);

            return $payment;
        });

        $this->activityLog->log($actor, 'payment.refunded', 'Payment of '.Money::format((float) $payment->amount).' was refunded', $payment);

        return $this->find($payment->uuid);
    }
}
