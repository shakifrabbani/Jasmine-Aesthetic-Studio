<?php

declare(strict_types=1);

namespace App\Enums;

enum FooterLinkGroup: string
{
    case QuickLinks = 'quick_links';
    case ServicesLinks = 'services_links';

    /** @return string[] */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
