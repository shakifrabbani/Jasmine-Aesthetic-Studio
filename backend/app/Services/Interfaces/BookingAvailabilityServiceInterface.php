<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Service;
use App\Models\Staff;
use Illuminate\Support\Carbon;

interface BookingAvailabilityServiceInterface
{
    /**
     * Throws a 422 ValidationException (on the `scheduled_at` field) if the
     * service is unavailable, or — when a staff member is assigned — if the
     * slot falls outside their working hours, inside a break, during
     * approved leave, or overlaps another of their appointments. Pass the
     * booking's own id via $excludeBookingId when checking a reschedule so
     * it doesn't conflict with itself.
     */
    public function assertBookable(
        Service $service,
        ?Staff $staff,
        Carbon $scheduledAt,
        Carbon $endsAt,
        ?int $excludeBookingId = null,
    ): void;

    /**
     * Open start times for a given staff/service/date, stepped every 15
     * minutes, filtered to slots that fit inside working hours, don't touch
     * a break, and don't overlap an existing appointment.
     *
     * @return array<int, array{start: string, end: string}>
     */
    public function availableSlots(Staff $staff, Service $service, Carbon $date): array;
}
