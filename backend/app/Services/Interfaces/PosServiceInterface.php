<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Booking;
use App\Models\Invoice;
use App\Models\User;
use Illuminate\Support\Collection;

/**
 * A branch's till (the desktop POS app). Every method operates on the
 * request's branch — a Branch Admin's own branch, or the branch a Super
 * Admin picked — and the routes refuse to run without one
 * (RequireBranchContext).
 */
interface PosServiceInterface
{
    /**
     * Rings up a sale in one transaction: the service lines become bookings
     * completed on the spot (so staff-performance and service reports see
     * them), free-text lines go on the invoice only, a real Invoice is issued
     * under the branch's own numbering, and it's paid in full right away.
     *
     * Safe to retry: a checkout repeated with the same `idempotency_key`
     * (the till never got the first reply) returns the bill it already
     * issued instead of ringing the sale up twice.
     *
     * @param  array{name?: ?string, phone?: ?string, email?: ?string, notes?: ?string, staff_uuid?: ?string, scheduled_at?: ?string, service_uuids?: string[], service_prices?: array<int, float|null>, custom_items?: array<int, array{description: string, unit_price: float}>, discount_amount?: ?float, discount_percent?: ?float, payment_method?: ?string, payment_reference?: ?string}  $data
     * @return array{bookings: Collection<int, Booking>, invoice: Invoice}
     */
    public function checkout(array $data, User $actor): array;

    /**
     * The till's end-of-day picture for one date (default today): sales,
     * cash collected per payment method, expenses, the day's appointment
     * pipeline, best-selling services and the latest bills.
     *
     * @return array<string, mixed>
     */
    public function summary(?string $date = null): array;

    /**
     * Books a phone/walk-in customer from the till: finds or creates the
     * customer by phone, books each service back-to-back (staff schedules
     * enforced, unlike a sale) and confirms them straight away — the branch
     * itself is taking the booking, so there's nothing left to approve.
     *
     * @param  array{name: string, phone: string, email?: ?string, service_uuids: string[], staff_uuid?: ?string, scheduled_at: string, notes?: ?string}  $data
     * @return Collection<int, Booking>
     */
    public function book(array $data, User $actor): Collection;

    /**
     * Checks out an existing appointment at the till: completes it (if it
     * isn't already), issues an invoice linked to it — plus any extra
     * free-text lines and a bill discount — and records the payment.
     *
     * @param  array{price?: ?float, custom_items?: array<int, array{description: string, unit_price: float}>, discount_amount?: ?float, discount_percent?: ?float, payment_method?: ?string, payment_reference?: ?string}  $data
     * @return array{booking: Booking, invoice: Invoice}
     */
    public function checkoutAppointment(string $appointmentUuid, array $data, User $actor): array;

    /**
     * The branch team for one day: each active/on-leave staff member with
     * that day's attendance mark (if any) and how many appointments they have.
     *
     * @return array<int, array<string, mixed>>
     */
    public function team(?string $date = null): array;
}
