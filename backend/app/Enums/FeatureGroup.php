<?php

declare(strict_types=1);

namespace App\Enums;

enum FeatureGroup: string
{
    case About = 'about';
    case WhyChooseUs = 'why_choose_us';

    /** @return string[] */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
