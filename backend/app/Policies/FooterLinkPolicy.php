<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\FooterLink;
use App\Models\User;

/** See PricingPlanPolicy's docblock — same reasoning, no roles system yet. */
class FooterLinkPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, FooterLink $footerLink): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, ?FooterLink $footerLink = null): bool
    {
        return true;
    }

    public function delete(User $user, ?FooterLink $footerLink = null): bool
    {
        return true;
    }

    public function restore(User $user, ?FooterLink $footerLink = null): bool
    {
        return true;
    }
}
