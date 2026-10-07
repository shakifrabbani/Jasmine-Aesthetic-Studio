<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Offer;
use App\Models\User;

/** See PricingPlanPolicy's docblock — same reasoning, no roles system yet. */
class OfferPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Offer $offer): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return true;
    }

    // $offer is nullable — some call sites (redeem-style actions with no
    // single instance in hand) authorize against the Offer::class string,
    // which Laravel resolves by calling this with just $user.
    public function update(User $user, ?Offer $offer = null): bool
    {
        return true;
    }

    public function delete(User $user, ?Offer $offer = null): bool
    {
        return true;
    }

    public function restore(User $user, ?Offer $offer = null): bool
    {
        return true;
    }
}
