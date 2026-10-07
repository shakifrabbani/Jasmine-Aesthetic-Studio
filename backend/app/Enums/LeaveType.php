<?php

declare(strict_types=1);

namespace App\Enums;

enum LeaveType: string
{
    case Sick = 'sick';
    case Casual = 'casual';
    case Annual = 'annual';
    case Unpaid = 'unpaid';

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
