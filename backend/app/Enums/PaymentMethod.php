<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * Distinct from the simpler 3-value payment_method already on `bookings`
 * (Module 8, untouched) — this is the full 4-method set the Finance module's
 * spec asks for, used by the new Payment/Expense ledgers only.
 */
enum PaymentMethod: string
{
    case Cash = 'cash';
    case Card = 'card';
    case BankTransfer = 'bank_transfer';
    case Online = 'online';

    public function label(): string
    {
        return match ($this) {
            self::BankTransfer => 'Bank Transfer',
            default => ucfirst($this->value),
        };
    }

    /** @return string[] */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
