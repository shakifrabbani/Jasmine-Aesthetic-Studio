<?php

declare(strict_types=1);

namespace App\Listeners;

use App\Events\BookingCancelled;
use App\Notifications\BookingCancelledNotification;
use Illuminate\Support\Facades\Notification;

/** Deliberately NOT ShouldQueue — see SendBookingConfirmedNotification's docblock. */
class SendBookingCancelledNotification
{
    public function handle(BookingCancelled $event): void
    {
        $email = $event->booking->customer?->email;
        if (! $email) {
            return;
        }

        Notification::route('mail', $email)->notify(new BookingCancelledNotification($event->booking, $event->reason));
    }
}
