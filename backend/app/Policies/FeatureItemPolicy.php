<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\FeatureItem;
use App\Models\User;

/** See PricingPlanPolicy's docblock — same reasoning, no roles system yet. */
class FeatureItemPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, FeatureItem $featureItem): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, ?FeatureItem $featureItem = null): bool
    {
        return true;
    }

    public function delete(User $user, ?FeatureItem $featureItem = null): bool
    {
        return true;
    }

    public function restore(User $user, ?FeatureItem $featureItem = null): bool
    {
        return true;
    }
}
