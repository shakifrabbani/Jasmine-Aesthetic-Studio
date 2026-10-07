<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Booking;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

interface AppointmentServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): Booking;

    /**
     * @param  bool  $enforceAvailability  false only for a POS sale being rung up
     *                                     after the fact — the service was already
     *                                     performed, so the staff member's schedule
     *                                     must not be able to block the sale.
     */
    public function book(array $data, ?User $actor, bool $enforceAvailability = true): Booking;

    public function update(string $uuid, array $data, ?User $actor): Booking;

    /** Time-only move — see AppointmentService::reschedule()'s docblock for how this differs from update(). */
    public function reschedule(string $uuid, string $newScheduledAt, ?User $actor): Booking;

    public function approve(string $uuid, ?User $actor): Booking;

    public function reject(string $uuid, ?string $reason, ?User $actor): Booking;

    public function cancel(string $uuid, ?string $reason, ?User $actor): Booking;

    /**
     * Also generates the invoice number (if not already set) and awards
     * reward points to the customer — see AppointmentService's docblock.
     */
    public function complete(string $uuid, ?User $actor): Booking;

    /**
     * What the admin's "Mark as Completed" action actually calls — complete()
     * above plus a real (unpaid) Invoice, one item for this booking's
     * service, so a website-originated appointment shows up in Invoices /
     * Payments / Finance Dashboard exactly like a kiosk sale does, just
     * unpaid until admin records payment on it — instead of only updating
     * the lightweight invoice_number/payment_status columns on the booking
     * itself. Never called from the kiosk's own checkout() path, which
     * creates (and immediately pays) its own Invoice separately — this
     * checks for an existing Invoice on the booking first, so it can't
     * double-invoice if it ever were.
     */
    public function completeAndInvoice(string $uuid, ?User $actor): Booking;

    public function markNoShow(string $uuid, ?User $actor): Booking;

    public function delete(string $uuid, ?User $actor): void;

    public function assignStaff(string $uuid, ?string $staffUuid, ?User $actor): Booking;

    public function recordPayment(string $uuid, array $data, ?User $actor): Booking;

    /** @throws \RuntimeException if the customer has no email on file */
    public function sendReminder(string $uuid, ?User $actor): Booking;

    /** @return array<int, array{start: string, end: string}> */
    public function availableSlots(string $staffUuid, string $serviceUuid, string $date): array;

    /** @return array{year: int, month: int, days: \Illuminate\Support\Collection} */
    public function calendar(?int $year = null, ?int $month = null): array;

    /** @return Collection<int, Booking> */
    public function listForCustomer(string $customerUuid): Collection;
}
