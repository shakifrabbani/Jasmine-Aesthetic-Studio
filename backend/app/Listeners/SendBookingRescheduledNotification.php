<?php

declare(strict_types=1);

namespace App\Listeners;

use App\Events\BookingRescheduled;
use App\Notifications\BookingRescheduledNotification;
use Illuminate\Support\Facades\Notification;

/** Deliberately NOT ShouldQueue — see SendBookingConfirmedNotification's docblock. */
class SendBookingRescheduledNotification
{
    public function handle(BookingRescheduled $event): void
    {
        $email = $event->booking->customer?->email;
        if (! $email) {
            return;
        }

        Notification::route('mail', $email)->notify(new BookingRescheduledNotification($event->booking, $event->previousScheduledAt));
    }
}
