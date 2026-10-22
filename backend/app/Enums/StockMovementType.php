<?php

declare(strict_types=1);

namespace App\Enums;

/** Why a product's stock changed (product_stock_movements.type). */
enum StockMovementType: string
{
    /** The units in stock when the product was added. */
    case Opening = 'opening';
    /** New stock arrived. */
    case Restock = 'restock';
    /** A manual correction — a count that didn't match, damage, a loss. */
    case Adjustment = 'adjustment';
    /** Sold on a bill. */
    case Sale = 'sale';
    /** A bill was voided: its units went back on the shelf. */
    case Void = 'void';

    public function label(): string
    {
        return match ($this) {
            self::Opening => 'Opening stock',
            self::Restock => 'Restock',
            self::Adjustment => 'Adjustment',
            self::Sale => 'Sale',
            self::Void => 'Bill voided',
        };
    }

    /** What an admin can record by hand (the others come from adding a product or a bill). @return string[] */
    public static function manual(): array
    {
        return [self::Restock->value, self::Adjustment->value];
    }
}
