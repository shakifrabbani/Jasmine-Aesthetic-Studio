<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Coupon;
use App\Models\User;
use Illuminate\Pagination\LengthAwarePaginator;

interface CouponServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function trashed(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): Coupon;

    public function create(array $data, ?User $actor): Coupon;

    public function update(string $uuid, array $data, ?User $actor): Coupon;

    public function delete(string $uuid, ?User $actor): void;

    public function restore(string $uuid, ?User $actor): Coupon;

    /**
     * Dry-run — checks dates/limits/minimum amount but records nothing.
     *
     * @return array{valid: bool, reason: ?string, discount_amount: ?float, coupon: ?Coupon}
     */
    public function validate(string $code, ?string $customerUuid, ?float $orderAmount): array;

    /**
     * Re-validates, then — only if still valid — records the redemption
     * (increments usage_count, logs a coupon_redemptions row).
     *
     * @return array{valid: bool, reason: ?string, discount_amount: ?float, coupon: ?Coupon}
     */
    public function redeem(string $code, ?string $customerUuid, ?float $orderAmount): array;
}
