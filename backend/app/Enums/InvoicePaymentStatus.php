<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * Server-managed, never client-settable directly — recalculated from the
 * invoice's non-refunded Payments every time one is recorded or refunded
 * (see InvoicePaymentStatusResolver). A client can influence it only
 * indirectly, by recording/refunding a payment.
 */
enum InvoicePaymentStatus: string
{
    case Unpaid = 'unpaid';
    case PartiallyPaid = 'partially_paid';
    case Paid = 'paid';
    case Refunded = 'refunded';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::PartiallyPaid => 'Partially Paid',
            default => ucfirst($this->value),
        };
    }

    /** @return string[] */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
