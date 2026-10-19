<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\Coupon;
use App\Models\CouponRedemption;
use App\Repositories\Interfaces\CouponRepositoryInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;

class CouponRepository extends BaseRepository implements CouponRepositoryInterface
{
    protected array $searchable = ['code'];

    protected array $filterable = ['status', 'discount_type'];

    protected array $sortable = ['code', 'expires_at', 'usage_count', 'created_at'];

    public function __construct(Coupon $model)
    {
        parent::__construct($model);
    }

    public function paginate(int $perPage = 15, array $columns = ['*'], ?int $visibleAtBranchId = null): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery())
            ->when($visibleAtBranchId, fn ($query, $id) => $query->visibleAtBranch($id))
            ->with(['services:id,uuid,name', 'branches:id,uuid,name', 'ownerBranch:id,uuid,name'])
            ->paginate($perPage, $columns)
            ->withQueryString();
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?Coupon
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var Coupon|null */
        return $query->with(['services:id,uuid,name', 'branches:id,uuid,name', 'ownerBranch:id,uuid,name'])->where('uuid', $uuid)->first();
    }

    public function findByCode(string $code): ?Coupon
    {
        /** @var Coupon|null */
        return $this->model->newQuery()->with(['services:id,uuid,name', 'branches:id,uuid,name'])->where('code', strtoupper($code))->first();
    }

    public function updateByUuid(string $uuid, array $attributes): Coupon
    {
        $coupon = $this->findByUuid($uuid);

        if (! $coupon) {
            throw (new ModelNotFoundException)->setModel(Coupon::class, [$uuid]);
        }

        $coupon->update($attributes);

        return $coupon->fresh(['services']) ?? $coupon;
    }

    public function deleteByUuid(string $uuid): bool
    {
        return (bool) $this->findByUuid($uuid)?->delete();
    }

    public function restoreByUuid(string $uuid): bool
    {
        return (bool) $this->findByUuid($uuid, withTrashed: true)?->restore();
    }

    public function paginateTrashed(int $perPage = 15, ?int $visibleAtBranchId = null): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery()->onlyTrashed())
            ->when($visibleAtBranchId, fn ($query, $id) => $query->visibleAtBranch($id))
            ->with(['services:id,uuid,name', 'branches:id,uuid,name', 'ownerBranch:id,uuid,name'])
            ->paginate($perPage)
            ->withQueryString();
    }

    public function codeExists(string $code, ?string $exceptUuid = null): bool
    {
        return $this->model->newQuery()
            ->withTrashed()
            ->where('code', strtoupper($code))
            ->when($exceptUuid, fn ($query) => $query->where('uuid', '!=', $exceptUuid))
            ->exists();
    }

    public function countCustomerRedemptions(int $couponId, int $customerId, bool $current = false): int
    {
        return CouponRedemption::query()
            ->where('coupon_id', $couponId)
            ->where('customer_id', $customerId)
            ->where('status', CouponRedemption::STATUS_REDEEMED)
            // A locking read is a *current* read: under MySQL's REPEATABLE
            // READ a plain one inside a sale's transaction answers from the
            // snapshot taken at its first read — before a use another till
            // committed while this sale waited for the coupon's row lock.
            ->when($current, fn ($query) => $query->lockForUpdate())
            ->count();
    }
}
