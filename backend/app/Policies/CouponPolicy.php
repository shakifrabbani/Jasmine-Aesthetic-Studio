<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Coupon;
use App\Models\User;

/** See PricingPlanPolicy's docblock — same reasoning, no roles system yet. */
class CouponPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Coupon $coupon): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return true;
    }

    // $coupon is nullable — validate/redeem authorize against the
    // Coupon::class string (no single instance in hand until the code is
    // looked up inside the service), which Laravel resolves by calling this
    // with just $user.
    public function update(User $user, ?Coupon $coupon = null): bool
    {
        return true;
    }

    public function delete(User $user, ?Coupon $coupon = null): bool
    {
        return true;
    }

    public function restore(User $user, ?Coupon $coupon = null): bool
    {
        return true;
    }
}
