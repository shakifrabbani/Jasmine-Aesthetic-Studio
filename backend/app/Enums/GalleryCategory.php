<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * Replaces free-text `galleries.category` (Module 9) with this module's
 * fixed list — the column itself is unchanged (still a plain string), only
 * validation/casting is tightened. Safe because the table had no real
 * content depending on the old free-form values.
 */
enum GalleryCategory: string
{
    case Hair = 'Hair';
    case Makeup = 'Makeup';
    case Nails = 'Nails';
    case Spa = 'Spa';
    case Facial = 'Facial';
    case Bridal = 'Bridal';
    case Salon = 'Salon';
    case Other = 'Other';

    /** @return string[] */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
