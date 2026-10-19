<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\CashSession;
use App\Models\Invoice;
use App\Models\User;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Validation\ValidationException;

interface InvoiceServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function trashed(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): Invoice;

    /**
     * @param  array<int, array{description: string, quantity: int, unit_price: float}>  $items
     *                                                                                           Subtotal/tax/total are always computed from these + $data['discount_amount']/$data['tax_rate']
     *                                                                                           server-side — any of those keys present in $data are ignored, never trusted.
     *                                                                                           $data['source'] (App\Enums\InvoiceSource value) defaults to 'admin' when omitted —
     *                                                                                           only PublicBookingService::checkout() passes 'kiosk'.
     */
    public function create(array $data, array $items, ?User $actor): Invoice;

    /**
     * Totals are recomputed from the new lines. Refused for a voided bill,
     * and when the new total would be less than what has already been paid.
     *
     * @throws ValidationException
     */
    public function update(string $uuid, array $data, array $items, ?User $actor): Invoice;

    /**
     * Soft delete. Refused while the bill still holds completed payments —
     * void it (or refund them) first, so no money is left behind without a
     * bill to account for it.
     *
     * @throws ValidationException
     */
    public function delete(string $uuid, ?User $actor): void;

    public function restore(string $uuid, ?User $actor): Invoice;

    /**
     * Reverses a bill the branch issued: refunds its payments, cancels the
     * appointments it completed (so they stop counting as revenue) and marks
     * it voided with who/when/why. The invoice stays on record — numbering
     * stays gap-free and the Super Admin can audit every reversal.
     */
    /** $drawer: the open counter session cash refunds are paid out of (null = not from a drawer). */
    public function void(string $uuid, string $reason, ?User $actor, ?CashSession $drawer = null): Invoice;

    /** Marks sent_at and (optionally) emails the customer a PDF copy. */
    public function send(string $uuid, ?User $actor): Invoice;

    /**
     * Recomputes paid_amount (sum of non-refunded Payments), payment_status,
     * and payment_method from the invoice's Payments — the only place these
     * three columns are ever written. Called by PaymentService inside the
     * same transaction as recording/refunding a payment. The result is also
     * mirrored onto the payment status of the appointments the bill charged.
     */
    public function recalculateBalance(string $uuid): Invoice;
}
