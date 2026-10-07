<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\Coupon;
use Illuminate\Pagination\LengthAwarePaginator;

interface CouponRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid, bool $withTrashed = false): ?Coupon;

    public function findByCode(string $code): ?Coupon;

    public function updateByUuid(string $uuid, array $attributes): Coupon;

    public function deleteByUuid(string $uuid): bool;

    public function restoreByUuid(string $uuid): bool;

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator;

    public function codeExists(string $code, ?string $exceptUuid = null): bool;

    public function countCustomerRedemptions(int $couponId, int $customerId): int;

    public function recordRedemption(int $couponId, ?int $customerId, ?float $orderAmount, float $discountApplied): void;
}
