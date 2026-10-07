<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\PricingPlan;
use App\Models\User;

/**
 * There's no roles/permissions system yet (see the backend README's Module 6
 * note) — every authenticated admin can do everything today, so every
 * ability here is trivially true. This class exists as the correct
 * extension point for when roles land, rather than scattering ad-hoc
 * `$request->user() !== null` checks through controllers; auth:sanctum
 * middleware is what actually keeps unauthenticated requests out.
 */
class PricingPlanPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, PricingPlan $plan): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return true;
    }

    // $plan is nullable: bulk-update/reorder authorize against the
    // PricingPlan::class string (no single instance in hand), which Laravel
    // resolves by calling this with just $user — an optional param avoids
    // an arity error on that call path, same reasoning for delete()/restore().
    public function update(User $user, ?PricingPlan $plan = null): bool
    {
        return true;
    }

    public function delete(User $user, ?PricingPlan $plan = null): bool
    {
        return true;
    }

    public function restore(User $user, ?PricingPlan $plan = null): bool
    {
        return true;
    }
}
