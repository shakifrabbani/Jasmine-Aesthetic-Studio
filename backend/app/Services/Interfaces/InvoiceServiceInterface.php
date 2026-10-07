<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Invoice;
use App\Models\User;
use Illuminate\Pagination\LengthAwarePaginator;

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

    public function update(string $uuid, array $data, array $items, ?User $actor): Invoice;

    public function delete(string $uuid, ?User $actor): void;

    public function restore(string $uuid, ?User $actor): Invoice;

    /**
     * Reverses a bill the branch issued: refunds its payments, cancels the
     * appointments it completed (so they stop counting as revenue) and marks
     * it voided with who/when/why. The invoice stays on record — numbering
     * stays gap-free and the Super Admin can audit every reversal.
     */
    public function void(string $uuid, string $reason, ?User $actor): Invoice;

    /** Marks sent_at and (optionally) emails the customer a PDF copy. */
    public function send(string $uuid, ?User $actor): Invoice;

    /**
     * Recomputes paid_amount (sum of non-refunded Payments), payment_status,
     * and payment_method from the invoice's Payments — the only place these
     * three columns are ever written. Called by PaymentService inside the
     * same transaction as recording/refunding a payment.
     */
    public function recalculateBalance(string $uuid): Invoice;
}
