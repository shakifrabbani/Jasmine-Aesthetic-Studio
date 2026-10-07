<?php

declare(strict_types=1);

namespace App\Enums;

/** Shared by every simple show/hide-on-the-live-site CMS toggle (hero slides, feature items). */
enum CmsStatus: string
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
