<?php

declare(strict_types=1);

namespace App\Enums;

enum StaffStatus: string
{
    case Active = 'active';
    case Inactive = 'inactive';
    case OnLeave = 'on_leave';

    public function label(): string
    {
        return match ($this) {
            self::OnLeave => 'On Leave',
            default => ucfirst($this->value),
        };
    }

    /** @return string[] */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
