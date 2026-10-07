<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Models\Invoice;
use App\Services\Interfaces\InvoicePdfServiceInterface;
use App\Support\Brand;
use App\Support\Money;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Deliberately NOT ShouldQueue — see Module 13's booking notifications for why. */
class InvoiceNotification extends Notification
{
    use Queueable;

    public function __construct(private readonly Invoice $invoice) {}

    /** @return string[] */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $pdf = app(InvoicePdfServiceInterface::class)->render($this->invoice);

        return (new MailMessage)
            ->subject("Invoice {$this->invoice->invoice_number} from ".Brand::withBranch($this->invoice->branch))
            ->greeting("Hi {$this->invoice->customer->name},")
            ->line('Please find your invoice attached.')
            ->line('Total: '.Money::format($this->invoice->total))
            ->line('Remaining balance: '.Money::format($this->invoice->remainingAmount()))
            ->attachData($pdf, "invoice-{$this->invoice->invoice_number}.pdf", ['mime' => 'application/pdf']);
    }
}
