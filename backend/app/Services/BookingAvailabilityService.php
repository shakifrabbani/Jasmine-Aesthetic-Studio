<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\BookingStatus;
use App\Enums\LeaveStatus;
use App\Enums\ServiceStatus;
use App\Models\Booking;
use App\Models\Service;
use App\Models\Staff;
use App\Models\StaffLeave;
use App\Models\StaffWorkingHour;
use App\Services\Interfaces\BookingAvailabilityServiceInterface;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

/**
 * A staff member with no working-hours row at all for a given weekday is
 * treated as unavailable that day (not "open all day") — the schedule is
 * opt-in per day, matching the UI's "Available" toggle per row.
 */
final class BookingAvailabilityService implements BookingAvailabilityServiceInterface
{
    private const int SLOT_STEP_MINUTES = 15;

    private const array NON_BLOCKING_STATUSES = [
        BookingStatus::Cancelled->value,
        BookingStatus::Rejected->value,
        BookingStatus::NoShow->value,
    ];

    public function assertBookable(
        Service $service,
        ?Staff $staff,
        Carbon $scheduledAt,
        Carbon $endsAt,
        ?int $excludeBookingId = null,
    ): void {
        if ($service->status !== ServiceStatus::Published) {
            $this->fail("\"{$service->name}\" is not currently available for booking.");
        }

        if (! $staff) {
            return;
        }

        if ($this->isOnLeave($staff, $scheduledAt)) {
            $this->fail("{$staff->name} is on approved leave on {$scheduledAt->toDateString()}.");
        }

        $hours = StaffWorkingHour::query()
            ->where('staff_id', $staff->id)
            ->where('day_of_week', $scheduledAt->dayOfWeek)
            ->first();

        if (! $hours || ! $hours->is_available) {
            $this->fail("{$staff->name} does not work on {$scheduledAt->format('l')}s.");
        }

        $start = $scheduledAt->format('H:i:s');
        $end = $endsAt->format('H:i:s');

        if ($endsAt->toDateString() !== $scheduledAt->toDateString() || $start < $hours->start_time || $end > $hours->end_time) {
            $this->fail(
                "{$staff->name}'s working hours on {$scheduledAt->format('l')} are ".
                substr((string) $hours->start_time, 0, 5).'–'.substr((string) $hours->end_time, 0, 5).'.',
            );
        }

        if ($hours->break_start && $hours->break_end && $start < $hours->break_end && $end > $hours->break_start) {
            $this->fail(
                "That time overlaps {$staff->name}'s break (".
                substr((string) $hours->break_start, 0, 5).'–'.substr((string) $hours->break_end, 0, 5).').',
            );
        }

        // Row-locks any existing overlapping bookings for this staff member
        // so a concurrent request checking the same slot blocks on this
        // transaction rather than racing it — see AppointmentService::book()
        // for the staff-row lock that closes the "no existing row yet" gap.
        $overlaps = Booking::query()
            ->where('staff_id', $staff->id)
            ->whereNotIn('status', self::NON_BLOCKING_STATUSES)
            ->when($excludeBookingId, fn ($query) => $query->where('id', '!=', $excludeBookingId))
            ->where('scheduled_at', '<', $endsAt)
            ->where('ends_at', '>', $scheduledAt)
            ->lockForUpdate()
            ->exists();

        if ($overlaps) {
            $this->fail("{$staff->name} already has an appointment that overlaps this time.");
        }
    }

    public function availableSlots(Staff $staff, Service $service, Carbon $date): array
    {
        $hours = StaffWorkingHour::query()
            ->where('staff_id', $staff->id)
            ->where('day_of_week', $date->dayOfWeek)
            ->first();

        if (! $hours || ! $hours->is_available || $this->isOnLeave($staff, $date)) {
            return [];
        }

        $duration = $service->durationForScheduling();
        $dayStart = $date->copy()->setTimeFromTimeString((string) $hours->start_time);
        $dayEnd = $date->copy()->setTimeFromTimeString((string) $hours->end_time);
        $breakStart = $hours->break_start ? $date->copy()->setTimeFromTimeString((string) $hours->break_start) : null;
        $breakEnd = $hours->break_end ? $date->copy()->setTimeFromTimeString((string) $hours->break_end) : null;

        $existing = Booking::query()
            ->where('staff_id', $staff->id)
            ->whereNotIn('status', self::NON_BLOCKING_STATUSES)
            ->whereDate('scheduled_at', $date->toDateString())
            ->get(['scheduled_at', 'ends_at']);

        $slots = [];
        $cursor = $dayStart->copy();

        while ($cursor->copy()->addMinutes($duration)->lte($dayEnd)) {
            $slotEnd = $cursor->copy()->addMinutes($duration);

            $touchesBreak = $breakStart && $breakEnd && $cursor->lt($breakEnd) && $slotEnd->gt($breakStart);
            $touchesBooking = $existing->contains(
                fn (Booking $booking) => $cursor->lt($booking->ends_at) && $slotEnd->gt($booking->scheduled_at),
            );

            if (! $touchesBreak && ! $touchesBooking) {
                $slots[] = ['start' => $cursor->format('H:i'), 'end' => $slotEnd->format('H:i')];
            }

            $cursor->addMinutes(self::SLOT_STEP_MINUTES);
        }

        return $slots;
    }

    private function isOnLeave(Staff $staff, Carbon $date): bool
    {
        return StaffLeave::query()
            ->where('staff_id', $staff->id)
            ->where('status', LeaveStatus::Approved->value)
            ->whereDate('start_date', '<=', $date->toDateString())
            ->whereDate('end_date', '>=', $date->toDateString())
            ->exists();
    }

    private function fail(string $message): never
    {
        throw ValidationException::withMessages(['scheduled_at' => [$message]]);
    }
}
