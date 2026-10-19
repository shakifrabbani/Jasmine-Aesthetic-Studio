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

    /** $visibleAtBranchId: only the coupons that branch can use (a Branch Admin's view). */
    public function paginate(int $perPage = 15, array $columns = ['*'], ?int $visibleAtBranchId = null): LengthAwarePaginator;

    public function paginateTrashed(int $perPage = 15, ?int $visibleAtBranchId = null): LengthAwarePaginator;

    public function codeExists(string $code, ?string $exceptUuid = null): bool;

    /**
     * Uses by this client that still stand (a voided bill's reversed use
     * doesn't count). $current: read the latest committed rows (a locking
     * read) — required inside a sale's transaction.
     */
    public function countCustomerRedemptions(int $couponId, int $customerId, bool $current = false): int;
}
