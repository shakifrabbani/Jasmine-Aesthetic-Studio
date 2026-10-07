<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\HeroSlide;
use App\Models\User;

/** See PricingPlanPolicy's docblock — same reasoning, no roles system yet. */
class HeroSlidePolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, HeroSlide $heroSlide): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, ?HeroSlide $heroSlide = null): bool
    {
        return true;
    }

    public function delete(User $user, ?HeroSlide $heroSlide = null): bool
    {
        return true;
    }

    public function restore(User $user, ?HeroSlide $heroSlide = null): bool
    {
        return true;
    }
}
