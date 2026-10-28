<?php

declare(strict_types=1);

namespace App\Enums;

/** Which paid invoice lines of a staff member earn them commission. */
enum CommissionBasis: string
{
    case Services = 'services';
    case SelectedServices = 'selected_services';
    case ProductSales = 'product_sales';
    case AllSales = 'all_sales';

    public function label(): string
    {
        return match ($this) {
            self::Services => 'All services they perform',
            self::SelectedServices => 'Selected services only',
            self::ProductSales => 'Product sales',
            self::AllSales => 'Services and product sales',
        };
    }

    /** @return string[] */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
