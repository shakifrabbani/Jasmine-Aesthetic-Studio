<?php

declare(strict_types=1);

namespace App\Enums;

/** Whether a one-off payroll adjustment adds to or takes from the month's pay. */
enum AdjustmentKind: string
{
    case Earning = 'earning';
    case Deduction = 'deduction';

    /** @return string[] categories allowed for this kind */
    public function categories(): array
    {
        return match ($this) {
            self::Earning => ['bonus', 'overtime', 'allowance', 'tip_share', 'other'],
            self::Deduction => ['absence', 'late', 'penalty', 'tax', 'other'],
        };
    }
}
