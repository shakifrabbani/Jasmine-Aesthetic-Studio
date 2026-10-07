<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * An inactive branch disappears from the public site's branch picker, and
 * its branch admins can no longer sign in to (or keep using) the POS —
 * but none of its historical data is touched, so reactivating it later
 * brings everything back exactly as it was.
 */
enum BranchStatus: string
{
    case Active = 'active';
    case Inactive = 'inactive';

    public function label(): string
    {
        return ucfirst($this->value);
    }

    /** @return string[] */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
