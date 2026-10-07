<?php

declare(strict_types=1);

namespace App\Listeners;

use App\Events\BookingConfirmed;
use App\Notifications\BookingConfirmedNotification;
use Illuminate\Support\Facades\Notification;

/**
 * Deliberately NOT ShouldQueue — QUEUE_CONNECTION=database in this project
 * but no queue worker runs in dev, so a queued listener would sit in the
 * `jobs` table forever. Same synchronous-send convention as the existing
 * AppointmentReminderNotification dispatch in AppointmentService.
 */
class SendBookingConfirmedNotification
{
    public function handle(BookingConfirmed $event): void
    {
        $email = $event->booking->customer?->email;
        if (! $email) {
            return;
        }

        Notification::route('mail', $email)->notify(new BookingConfirmedNotification($event->booking));
    }
}
