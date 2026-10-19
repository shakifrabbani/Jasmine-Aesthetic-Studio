<?php

declare(strict_types=1);

namespace App\Enums;

/** Cash going into or out of a drawer other than a sale, payment or refund. */
enum CashMovementType: string
{
    case CashIn = 'cash_in';
    case CashOut = 'cash_out';
    /** Petty cash paid out for an expense — also recorded as an Expense. */
    case Expense = 'expense';

    public function label(): string
    {
        return match ($this) {
            self::CashIn => 'Cash in',
            self::CashOut => 'Cash out',
            self::Expense => 'Petty cash expense',
        };
    }

    public function isOut(): bool
    {
        return $this !== self::CashIn;
    }

    /** @return string[] */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
