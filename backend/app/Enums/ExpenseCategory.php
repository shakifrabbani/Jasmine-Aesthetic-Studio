<?php

declare(strict_types=1);

namespace App\Enums;

enum ExpenseCategory: string
{
    case Rent = 'rent';
    case Utilities = 'utilities';
    case Salaries = 'salaries';
    case Products = 'products';
    case Marketing = 'marketing';
    case Maintenance = 'maintenance';
    case Other = 'other';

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
