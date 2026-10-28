<?php

declare(strict_types=1);

namespace App\Enums;

/** How a staff member is paid. */
enum SalaryType: string
{
    case Fixed = 'fixed';
    case FixedCommission = 'fixed_commission';
    case CommissionOnly = 'commission_only';
    case FixedIncentive = 'fixed_incentive';

    public function label(): string
    {
        return match ($this) {
            self::Fixed => 'Fixed salary',
            self::FixedCommission => 'Fixed salary + commission',
            self::CommissionOnly => 'Commission only',
            self::FixedIncentive => 'Fixed salary + incentive',
        };
    }

    public function paysBase(): bool
    {
        return $this !== self::CommissionOnly;
    }

    public function paysCommission(): bool
    {
        return $this === self::FixedCommission || $this === self::CommissionOnly;
    }

    public function paysIncentive(): bool
    {
        return $this === self::FixedIncentive;
    }

    /** @return string[] */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
