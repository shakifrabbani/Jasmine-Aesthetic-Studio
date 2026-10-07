<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Models\Booking;
use App\Support\Brand;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Carbon;

class BookingRescheduledNotification extends Notification
{
    use Queueable;

    public function __construct(private readonly Booking $booking, private readonly Carbon $previousScheduledAt) {}

    /** @return string[] */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $was = $this->previousScheduledAt->format('l, F j \a\t g:i A');
        $now = $this->booking->scheduled_at->format('l, F j \a\t g:i A');

        return (new MailMessage)
            ->subject('Your appointment at '.Brand::withBranch($this->booking->branch).' was rescheduled')
            ->greeting("Hi {$this->booking->customer->name},")
            ->line("Your appointment for {$this->booking->service->name} has been moved.")
            ->line("Previously: {$was}")
            ->line("Now: {$now}")
            ->line($this->whereLine())
            ->line('Reference: '.$this->booking->reference);
    }

    /** "Where: Gulberg Branch — 12 Main Blvd, Lahore · +92 ..." for multi-branch clarity. */
    private function whereLine(): string
    {
        $branch = $this->booking->branch;
        $location = Brand::branchLocation($branch);

        return 'Where: '.($branch?->name ?? Brand::name()).($location ? " — {$location}" : '');
    }
}
