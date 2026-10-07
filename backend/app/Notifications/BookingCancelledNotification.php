<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Models\Booking;
use App\Support\Brand;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class BookingCancelledNotification extends Notification
{
    use Queueable;

    public function __construct(private readonly Booking $booking, private readonly ?string $reason = null) {}

    /** @return string[] */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $when = $this->booking->scheduled_at->format('l, F j \a\t g:i A');

        $message = (new MailMessage)
            ->subject('Your appointment at '.Brand::withBranch($this->booking->branch).' was cancelled')
            ->greeting("Hi {$this->booking->customer->name},")
            ->line("Your appointment for {$this->booking->service->name} on {$when} has been cancelled.")
            ->line('Reference: '.$this->booking->reference);

        if ($this->reason) {
            $message->line("Reason: {$this->reason}");
        }

        return $message->line('Please contact us if you would like to book a new time.');
    }
}
