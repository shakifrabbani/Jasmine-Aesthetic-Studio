<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Booking;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

/**
 * The customer-facing counterpart to AppointmentServiceInterface — reuses
 * its book() for the actual row creation/availability rules rather than
 * duplicating them, and adds the two things an authenticated admin flow
 * never needed: picking the branch from a public request, and turning a
 * name+phone into a Customer record.
 */
interface PublicBookingServiceInterface
{
    /**
     * @param  ?string  $branchUuid  the branch being booked; may be omitted only
     *                               when the salon has exactly one active branch
     *
     * @throws ValidationException if the requested
     *                             slot isn't bookable — same messages assertBookable() already
     *                             produces (e.g. "{staff} already has an appointment that overlaps
     *                             this time."), safe to show a customer as-is.
     */
    public function checkAvailability(string $serviceUuid, ?string $staffUuid, string $scheduledAt, ?string $branchUuid = null): void;

    /**
     * @param  array{branch_uuid?: ?string, name: string, phone: string, email: ?string, notes: ?string, staff_uuid: ?string, scheduled_at: string, service_uuids: string[]}  $data
     * @return Collection<int, Booking> one row per service, scheduled back-to-back from scheduled_at
     */
    public function book(array $data): Collection;
}
