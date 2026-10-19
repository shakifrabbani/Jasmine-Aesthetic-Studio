<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Coupon;
use App\Models\User;

/**
 * Who may change a coupon. The routes already admit only the Super Admin and
 * Branch Admins, and CouponService hides other branches' coupons; this adds
 * ownership: the Super Admin changes any coupon, a Branch Admin only their
 * own branch's (never the salon's).
 */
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
        return $user->isSuperAdmin() || $user->isBranchAdmin();
    }

    // $coupon is nullable — validate authorizes against the Coupon::class
    // string (no single instance in hand until the code is looked up).
    public function update(User $user, ?Coupon $coupon = null): bool
    {
        return $this->owns($user, $coupon);
    }

    public function delete(User $user, ?Coupon $coupon = null): bool
    {
        return $this->owns($user, $coupon);
    }

    public function restore(User $user, ?Coupon $coupon = null): bool
    {
        return $this->owns($user, $coupon);
    }

    private function owns(User $user, ?Coupon $coupon): bool
    {
        if ($user->isSuperAdmin()) {
            return true;
        }

        return $user->isBranchAdmin() && $coupon !== null && $coupon->branch_id !== null && $coupon->branch_id === $user->branch_id;
    }
}
