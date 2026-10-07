<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\Coupon;
use App\Models\CouponRedemption;
use App\Repositories\Interfaces\CouponRepositoryInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;

class CouponRepository extends BaseRepository implements CouponRepositoryInterface
{
    protected array $searchable = ['code'];

    protected array $filterable = ['status', 'discount_type'];

    protected array $sortable = ['code', 'expires_at', 'usage_count', 'created_at'];

    public function __construct(Coupon $model)
    {
        parent::__construct($model);
    }

    public function paginate(int $perPage = 15, array $columns = ['*']): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery())
            ->with('services:id,uuid,name')
            ->paginate($perPage, $columns)
            ->withQueryString();
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?Coupon
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var Coupon|null */
        return $query->with('services:id,uuid,name')->where('uuid', $uuid)->first();
    }

    public function findByCode(string $code): ?Coupon
    {
        /** @var Coupon|null */
        return $this->model->newQuery()->with('services:id,uuid,name')->where('code', strtoupper($code))->first();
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

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery()->onlyTrashed())
            ->with('services:id,uuid,name')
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

    public function countCustomerRedemptions(int $couponId, int $customerId): int
    {
        return CouponRedemption::query()
            ->where('coupon_id', $couponId)
            ->where('customer_id', $customerId)
            ->count();
    }

    public function recordRedemption(int $couponId, ?int $customerId, ?float $orderAmount, float $discountApplied): void
    {
        CouponRedemption::query()->create([
            'coupon_id' => $couponId,
            'customer_id' => $customerId,
            'order_amount' => $orderAmount,
            'discount_applied' => $discountApplied,
            'redeemed_at' => Carbon::now(),
        ]);

        $this->model->newQuery()->whereKey($couponId)->increment('usage_count');
    }
}
