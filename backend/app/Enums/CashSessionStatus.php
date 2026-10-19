<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * A counter session's life: open (taking sales) → closing (the cashier has
 * counted and closed, but sales the till recorded offline are still on
 * their way — nothing else may join it) → closed (reconciled for good).
 */
enum CashSessionStatus: string
{
    case Open = 'open';
    case Closing = 'closing';
    case Closed = 'closed';

    public function label(): string
    {
        return match ($this) {
            self::Open => 'Open',
            self::Closing => 'Closed — waiting for offline sales',
            self::Closed => 'Closed',
        };
    }

    /** @return string[] */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
