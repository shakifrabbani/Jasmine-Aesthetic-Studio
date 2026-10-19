<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Booking;
use App\Models\Coupon;
use App\Models\Invoice;
use App\Models\Payment;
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
     * Rings up a sale in one transaction: the client is found (by phone) or
     * created, the menu lines become bookings completed on the spot by the
     * staff member who served (so staff-performance and service reports see
     * them), a coupon (if any) is claimed and its use recorded, a real
     * Invoice is issued under the branch's own numbering naming who served,
     * and it's paid in full right away. Locked prices can't be changed:
     * only an open-price item takes a price from the till.
     *
     * Safe to retry: a checkout repeated with the same `idempotency_key`
     * (the till never got the first reply) returns the bill it already
     * issued instead of ringing the sale up twice.
     *
     * @param  array{name: string, phone: string, email?: ?string, notes?: ?string, staff_uuid: string, scheduled_at?: ?string, service_uuids: string[], service_prices?: array<int, float|null>, discount_amount?: ?float, discount_percent?: ?float, coupon_code?: ?string, payment_method?: ?string, payment_reference?: ?string}  $data
     * @return array{bookings: Collection<int, Booking>, invoice: Invoice}
     */
    public function checkout(array $data, User $actor): array;

    /**
     * What a coupon would take off a bill — the same lines/prices checkout()
     * would charge (or an appointment being checked out). Records nothing.
     *
     * @param  array{code: string, phone?: ?string, service_uuids?: string[], service_prices?: array<int, float|null>, appointment_uuid?: ?string, price?: ?float}  $data
     * @return array{valid: bool, reason: ?string, discount_amount: ?float, coupon: ?Coupon}
     */
    public function checkCoupon(array $data): array;

    /** Unpaid / part-paid bills at this branch, newest first (max 25). */
    public function outstandingInvoices(?string $search): Collection;

    /**
     * Money collected at the till against an earlier bill, in the counter's
     * session. Idempotent by client_uuid.
     *
     * @return array{payment: Payment, invoice: Invoice}
     */
    public function collect(string $invoiceUuid, array $data, User $actor): array;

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
     * isn't already), issues an invoice linked to it — with a bill discount
     * or coupon — naming who served, and records the payment.
     *
     * @param  array{price?: ?float, staff_uuid?: ?string, discount_amount?: ?float, discount_percent?: ?float, coupon_code?: ?string, payment_method?: ?string, payment_reference?: ?string}  $data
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
