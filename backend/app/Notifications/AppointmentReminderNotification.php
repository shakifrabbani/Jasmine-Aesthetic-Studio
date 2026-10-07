<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Models\Booking;
use App\Support\Brand;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * MAIL_MAILER=log in local dev (same as password-reset emails) — this
 * writes to storage/logs/laravel.log instead of requiring a real mail
 * server. No SMS/push gateway is configured, so "Reminder" means email only
 * for now; swap/add channels in via() once one exists.
 */
class AppointmentReminderNotification extends Notification
{
    use Queueable;

    public function __construct(private readonly Booking $booking) {}

    /** @return string[] */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $when = $this->booking->scheduled_at->format('l, F j \a\t g:i A');

        return (new MailMessage)
            ->subject('Reminder: Your appointment at '.Brand::withBranch($this->booking->branch))
            ->greeting("Hi {$this->booking->customer->name},")
            ->line("This is a reminder for your upcoming appointment: {$this->booking->service->name}.")
            ->line("When: {$when}")
            ->line($this->whereLine())
            ->line('Reference: '.$this->booking->reference)
            ->line('We look forward to seeing you!');
    }

    /** "Where: Gulberg Branch — 12 Main Blvd, Lahore · +92 ..." for multi-branch clarity. */
    private function whereLine(): string
    {
        $branch = $this->booking->branch;
        $location = Brand::branchLocation($branch);

        return 'Where: '.($branch?->name ?? Brand::name()).($location ? " — {$location}" : '');
    }
}
