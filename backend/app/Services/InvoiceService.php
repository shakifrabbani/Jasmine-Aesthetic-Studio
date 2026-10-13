<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\BookingStatus;
use App\Enums\InvoicePaymentStatus;
use App\Enums\InvoiceSource;
use App\Enums\PaymentStatus;
use App\Enums\PaymentTransactionStatus;
use App\Models\Booking;
use App\Models\Branch;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Payment;
use App\Models\User;
use App\Notifications\InvoiceNotification;
use App\Repositories\Interfaces\BookingRepositoryInterface;
use App\Repositories\Interfaces\CustomerRepositoryInterface;
use App\Repositories\Interfaces\InvoiceRepositoryInterface;
use App\Repositories\Interfaces\PaymentRepositoryInterface;
use App\Repositories\Interfaces\ServiceRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\InvoiceServiceInterface;
use App\Support\BranchContext;
use App\Support\Money;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;

/**
 * Every total on an Invoice is derived here, never accepted from a request
 * verbatim — see create()/update(). paid_amount/payment_status/
 * payment_method are a second layer of "never trust the client": they're
 * only ever written by recalculateBalance(), driven off the Payments table,
 * never by a direct invoice update.
 *
 * The bill is also the single source of truth for whether an appointment is
 * paid: every change to a bill's balance is mirrored onto the bookings it
 * charged (syncBookingPayments()), so the appointment screens can never
 * disagree with the invoice.
 */
final class InvoiceService implements InvoiceServiceInterface
{
    public function __construct(
        private readonly InvoiceRepositoryInterface $repository,
        private readonly PaymentRepositoryInterface $payments,
        private readonly CustomerRepositoryInterface $customerRepository,
        private readonly BookingRepositoryInterface $bookingRepository,
        private readonly ServiceRepositoryInterface $serviceRepository,
        private readonly ActivityLogServiceInterface $activityLog,
        private readonly BranchContext $branchContext,
    ) {}

    public function list(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginate($perPage);
    }

    public function trashed(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginateTrashed($perPage);
    }

    public function find(string $uuid): Invoice
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Invoice::class, [$uuid]);
    }

    public function create(array $data, array $items, ?User $actor): Invoice
    {
        $customer = $this->customerRepository->findByUuid($data['customer_uuid'])
            ?? throw (new ModelNotFoundException)->setModel(Customer::class, [$data['customer_uuid']]);
        $booking = $this->resolveBooking($data['booking_uuid'] ?? null);
        $items = $this->resolveItemServices($items);
        // An invoice for a booking always belongs to that booking's branch.
        $branch = $this->branchContext->resolveForWrite($data['branch_uuid'] ?? null, $booking?->branch_id);

        $invoice = DB::transaction(function () use ($data, $items, $customer, $booking, $branch, $actor): Invoice {
            $invoiceNumber = $this->nextInvoiceNumber($branch);
            $totals = $this->computeTotals($items, $data);

            /** @var Invoice $invoice */
            $invoice = $this->repository->create([
                'branch_id' => $branch->getKey(),
                'invoice_number' => $invoiceNumber,
                'customer_id' => $customer->id,
                'booking_id' => $booking?->id,
                'source' => $data['source'] ?? InvoiceSource::Admin->value,
                // Only named when the till sent one, so bills raised without a
                // key never depend on that column.
                ...(isset($data['idempotency_key']) ? ['idempotency_key' => $data['idempotency_key']] : []),
                'issue_date' => $data['issue_date'],
                'due_date' => $data['due_date'] ?? null,
                'subtotal' => $totals['subtotal'],
                'discount_amount' => $totals['discount_amount'],
                'tax_amount' => $totals['tax_amount'],
                'total' => $totals['total'],
                'paid_amount' => 0,
                'payment_status' => InvoicePaymentStatus::Unpaid->value,
                'notes' => $data['notes'] ?? null,
                'created_by' => $actor?->id,
            ]);

            $this->saveItems($invoice, $totals['items']);

            return $invoice;
        });

        $this->activityLog->log($actor, 'invoice.created', "Invoice {$invoice->invoice_number} created for \"{$customer->name}\"", $invoice);

        return $this->find($invoice->uuid);
    }

    public function update(string $uuid, array $data, array $items, ?User $actor): Invoice
    {
        $existing = $this->find($uuid);

        // A voided bill is a closed record of a reversal — its figures are
        // what was reversed, and must stay that.
        if ($existing->isVoided()) {
            throw ValidationException::withMessages(['invoice' => ["Invoice {$existing->invoice_number} is void — it can't be edited."]]);
        }

        $items = $this->resolveItemServices($items);

        $invoice = DB::transaction(function () use ($existing, $data, $items): Invoice {
            $totals = $this->computeTotals($items, $data);

            // Money already taken can't exceed what the bill is for: that
            // would leave a "paid" bill with a negative balance and cash in
            // the till no bill accounts for. Refund the difference first.
            $paid = round($this->payments->totalPaidForInvoice($existing->getKey()), 2);
            if ($totals['total'] < $paid) {
                throw ValidationException::withMessages([
                    'items' => ['The new total ('.Money::format($totals['total']).') is less than what has already been paid ('.Money::format($paid).'). Refund a payment first.'],
                ]);
            }

            $invoice = $this->repository->updateByUuid($existing->uuid, [
                'issue_date' => $data['issue_date'],
                'due_date' => $data['due_date'] ?? null,
                'subtotal' => $totals['subtotal'],
                'discount_amount' => $totals['discount_amount'],
                'tax_amount' => $totals['tax_amount'],
                'total' => $totals['total'],
                'notes' => $data['notes'] ?? null,
            ]);

            $invoice->items()->delete();
            $this->saveItems($invoice, $totals['items']);

            return $invoice;
        });

        // The total may have moved relative to what's already been paid —
        // re-derive payment_status against the new total either way.
        $invoice = $this->recalculateBalance($invoice->uuid);

        $this->activityLog->log($actor, 'invoice.updated', "Invoice {$invoice->invoice_number} was updated", $invoice);

        return $invoice;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $invoice = $this->find($uuid);

        // Deleting a bill hides it from every sales figure, but its payments
        // would stay behind as money collected for no bill. Reverse the
        // money first (void, or refund each payment) — then it can go.
        if ($this->payments->totalPaidForInvoice($invoice->getKey()) > 0) {
            throw ValidationException::withMessages([
                'invoice' => ["Invoice {$invoice->invoice_number} still has payments on it. Void it (or refund its payments) first, then delete it."],
            ]);
        }

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'invoice.deleted', "Invoice {$invoice->invoice_number} was deleted", $invoice);
    }

    public function restore(string $uuid, ?User $actor): Invoice
    {
        $this->repository->restoreByUuid($uuid);
        $invoice = $this->find($uuid);

        $this->activityLog->log($actor, 'invoice.restored', "Invoice {$invoice->invoice_number} was restored", $invoice);

        return $invoice;
    }

    public function void(string $uuid, string $reason, ?User $actor): Invoice
    {
        $invoice = DB::transaction(function () use ($uuid, $reason, $actor): Invoice {
            // find() goes through the branch scope: a branch can only ever
            // void its own bills (anything else is a 404).
            $found = $this->find($uuid);

            /** @var Invoice $invoice */
            $invoice = Invoice::query()->whereKey($found->getKey())->lockForUpdate()->firstOrFail();

            if ($invoice->isVoided()) {
                throw ValidationException::withMessages(['invoice' => ["Invoice {$invoice->invoice_number} is already void."]]);
            }

            Payment::query()
                ->where('invoice_id', $invoice->getKey())
                ->where('status', PaymentTransactionStatus::Completed->value)
                ->update(['status' => PaymentTransactionStatus::Refunded->value]);

            $this->syncBookingPayments($invoice, InvoicePaymentStatus::Cancelled, null);

            // The appointments this bill completed: its own booking plus every
            // till line booking linked to it.
            Booking::query()
                ->where(fn ($q) => $q->where('id', $invoice->booking_id)->orWhere('invoice_id', $invoice->getKey()))
                ->where('status', BookingStatus::Completed->value)
                ->update(['status' => BookingStatus::Cancelled->value]);

            $invoice->update([
                'payment_status' => InvoicePaymentStatus::Cancelled->value,
                'paid_amount' => 0,
                'voided_at' => now(),
                'voided_by' => $actor?->id,
                'void_reason' => $reason,
            ]);

            return $invoice;
        });

        $this->activityLog->log($actor, 'invoice.voided', "Invoice {$invoice->invoice_number} was voided: {$reason}", $invoice);

        return $this->find($uuid);
    }

    public function send(string $uuid, ?User $actor): Invoice
    {
        $invoice = $this->find($uuid);

        if ($invoice->customer?->email) {
            Notification::route('mail', $invoice->customer->email)->notify(new InvoiceNotification($invoice));
        }

        $invoice = $this->repository->updateByUuid($uuid, ['sent_at' => now()]);

        $this->activityLog->log($actor, 'invoice.sent', "Invoice {$invoice->invoice_number} was sent to the customer", $invoice);

        return $invoice;
    }

    public function recalculateBalance(string $uuid): Invoice
    {
        $invoice = $this->find($uuid);

        // A voided bill is closed; its balance never comes back to life.
        if ($invoice->isVoided()) {
            return $invoice;
        }
        $paid = $this->payments->totalPaidForInvoice($invoice->getKey());
        $hasRefund = $invoice->payments()->where('status', PaymentTransactionStatus::Refunded->value)->exists();

        $status = match (true) {
            $paid <= 0 && $hasRefund => InvoicePaymentStatus::Refunded,
            $paid <= 0 => InvoicePaymentStatus::Unpaid,
            $paid >= (float) $invoice->total => InvoicePaymentStatus::Paid,
            default => InvoicePaymentStatus::PartiallyPaid,
        };

        $lastMethod = $invoice->payments()
            ->where('status', PaymentTransactionStatus::Completed->value)
            ->latest('paid_at')
            ->value('method');

        $invoice = $this->repository->updateByUuid($uuid, [
            'paid_amount' => round($paid, 2),
            'payment_status' => $status->value,
            'payment_method' => $lastMethod,
        ]);

        $this->syncBookingPayments($invoice, $status, $lastMethod instanceof \BackedEnum ? $lastMethod->value : $lastMethod);

        return $invoice;
    }

    /**
     * Mirrors the bill's payment state onto the appointments it charged —
     * its own booking plus every till-line booking linked to it. Bookings
     * only know paid / unpaid / refunded, so a part-paid bill reads unpaid
     * until it is settled, and a voided or refunded one reads refunded when
     * money was actually handed back.
     */
    private function syncBookingPayments(Invoice $invoice, InvoicePaymentStatus $status, ?string $method): void
    {
        $bookings = fn (): Builder => Booking::query()
            ->where(fn (Builder $q) => $q->where('id', $invoice->booking_id)->orWhere('invoice_id', $invoice->getKey()));

        if ($status === InvoicePaymentStatus::Paid) {
            $bookings()->update(['payment_status' => PaymentStatus::Paid->value, 'payment_method' => $method]);
            $bookings()->whereNull('paid_at')->update(['paid_at' => now()]);

            return;
        }

        $refunded = in_array($status, [InvoicePaymentStatus::Refunded, InvoicePaymentStatus::Cancelled], true)
            && $invoice->payments()->where('status', PaymentTransactionStatus::Refunded->value)->exists();

        $bookings()->update([
            'payment_status' => ($refunded ? PaymentStatus::Refunded : PaymentStatus::Unpaid)->value,
            'payment_method' => null,
            'paid_at' => null,
        ]);
    }

    /**
     * Turns each line's optional `service_uuid` into a `service_id` FK (and
     * drops the uuid) so the item can be linked back to the service/deal it
     * was rung up from. Lines with no `service_uuid` — or a stale one — just
     * get a null `service_id` and stay valid free-text lines. Kiosk checkout
     * already passes `service_id` directly, so that path is a no-op here.
     *
     * @param  array<int, array<string, mixed>>  $items
     * @return array<int, array<string, mixed>>
     */
    private function resolveItemServices(array $items): array
    {
        return array_map(function (array $item): array {
            if (! array_key_exists('service_id', $item)) {
                $uuid = $item['service_uuid'] ?? null;
                $item['service_id'] = $uuid
                    ? $this->serviceRepository->findByUuid($uuid)?->id
                    : null;
            }
            unset($item['service_uuid']);

            return $item;
        }, $items);
    }

    /**
     * @return array{subtotal: float, discount_amount: float, tax_amount: float, total: float, items: array}
     */
    private function computeTotals(array $items, array $data): array
    {
        $subtotal = 0.0;
        $preparedItems = [];

        foreach ($items as $item) {
            $quantity = max(1, (int) $item['quantity']);
            $unitPrice = max(0, (float) $item['unit_price']);
            $amount = round($quantity * $unitPrice, 2);
            $subtotal += $amount;

            $preparedItems[] = [
                'description' => $item['description'],
                'service_id' => $item['service_id'] ?? null,
                'quantity' => $quantity,
                'unit_price' => $unitPrice,
                'amount' => $amount,
            ];
        }

        $subtotal = round($subtotal, 2);
        $discount = min(max(0.0, (float) ($data['discount_amount'] ?? 0)), $subtotal);
        $taxableBase = $subtotal - $discount;
        $taxRate = max(0.0, (float) ($data['tax_rate'] ?? 0));
        $tax = round($taxableBase * $taxRate / 100, 2);
        $total = round($taxableBase + $tax, 2);

        return [
            'subtotal' => $subtotal,
            'discount_amount' => round($discount, 2),
            'tax_amount' => $tax,
            'total' => $total,
            'items' => $preparedItems,
        ];
    }

    private function saveItems(Invoice $invoice, array $items): void
    {
        foreach ($items as $item) {
            InvoiceItem::query()->create([...$item, 'invoice_id' => $invoice->getKey()]);
        }
    }

    /**
     * {BRANCH CODE}-{year}-{5-digit sequence} — e.g. GUL-2026-00042. Each
     * branch numbers its own invoices (what a branch's till and its
     * accountant expect), and the code prefix keeps every number unique
     * across branches. maxSequenceForPrefix() row-locks the matching rows
     * and this only ever runs inside the caller's transaction (create()),
     * so two concurrent sales at one branch can't mint the same number.
     */
    private function nextInvoiceNumber(Branch $branch): string
    {
        $prefix = sprintf('%s-%d-', $branch->code, (int) now()->format('Y'));
        $next = $this->repository->maxSequenceForPrefix($prefix) + 1;

        return sprintf('%s%05d', $prefix, $next);
    }

    private function resolveBooking(?string $bookingUuid): ?Booking
    {
        if (! $bookingUuid) {
            return null;
        }

        return $this->bookingRepository->findByUuid($bookingUuid)
            ?? throw (new ModelNotFoundException)->setModel(Booking::class, [$bookingUuid]);
    }
}
