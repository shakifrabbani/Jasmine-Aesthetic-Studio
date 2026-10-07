<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * Never stored — computed on read from `status` + `starts_at`/`ends_at`
 * (see Offer::availability()). This is the single badge the admin UI shows;
 * `status` and the raw dates stay separately editable underneath it.
 */
enum OfferAvailability: string
{
    case Inactive = 'inactive';
    case Upcoming = 'upcoming';
    case Active = 'active';
    case Expired = 'expired';

    public function label(): string
    {
        return ucfirst($this->value);
    }
}
