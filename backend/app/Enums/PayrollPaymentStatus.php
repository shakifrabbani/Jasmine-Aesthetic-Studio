<?php

declare(strict_types=1);

namespace App\Enums;

/** How much of an approved payroll has been paid out. Derived from its posted payments. */
enum PayrollPaymentStatus: string
{
    case Unpaid = 'unpaid';
    case PartiallyPaid = 'partially_paid';
    case Paid = 'paid';

    public function label(): string
    {
        return match ($this) {
            self::Unpaid => 'Unpaid',
            self::PartiallyPaid => 'Partially paid',
            self::Paid => 'Paid',
        };
    }

    public static function for(float $netPayable, float $paid): self
    {
        if ($paid <= 0) {
            return self::Unpaid;
        }

        return $paid + 0.004 >= $netPayable ? self::Paid : self::PartiallyPaid;
    }
}
