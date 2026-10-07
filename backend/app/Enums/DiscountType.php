<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * Shared by Offer and Coupon — unlike the app's usual one-enum-per-entity
 * convention (see e.g. GalleryStatus vs CategoryStatus, same shape but kept
 * separate), this genuinely is the same concept in both places: a
 * percentage-or-fixed-amount discount mechanism, not two domains that
 * happen to look alike.
 */
enum DiscountType: string
{
    case Percentage = 'percentage';
    case Fixed = 'fixed';

    public function label(): string
    {
        return match ($this) {
            self::Percentage => 'Percentage',
            self::Fixed => 'Fixed Amount',
        };
    }

    /** @return string[] */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
