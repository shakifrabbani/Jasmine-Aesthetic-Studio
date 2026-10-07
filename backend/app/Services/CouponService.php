<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\CouponStatus;
use App\Enums\DiscountType;
use App\Models\Coupon;
use App\Models\Customer;
use App\Models\Service;
use App\Models\User;
use App\Repositories\Interfaces\CouponRepositoryInterface;
use App\Repositories\Interfaces\CustomerRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\CouponServiceInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

final class CouponService implements CouponServiceInterface
{
    public function __construct(
        private readonly CouponRepositoryInterface $repository,
        private readonly CustomerRepositoryInterface $customerRepository,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function list(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginate($perPage);
    }

    public function trashed(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginateTrashed($perPage);
    }

    public function find(string $uuid): Coupon
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Coupon::class, [$uuid]);
    }

    public function create(array $data, ?User $actor): Coupon
    {
        $data['code'] = strtoupper($data['code']);
        $serviceUuids = Arr::pull($data, 'service_uuids', []);

        $coupon = DB::transaction(function () use ($data, $serviceUuids) {
            /** @var Coupon $coupon */
            $coupon = $this->repository->create($data);
            $coupon->services()->sync($this->resolveServiceIds($serviceUuids));

            return $coupon;
        });
        $coupon = $this->find($coupon->uuid);

        $this->activityLog->log($actor, 'coupon.created', "New coupon \"{$coupon->code}\" created", $coupon);

        return $coupon;
    }

    public function update(string $uuid, array $data, ?User $actor): Coupon
    {
        $data['code'] = strtoupper($data['code']);
        $serviceUuidsProvided = array_key_exists('service_uuids', $data);
        $serviceUuids = Arr::pull($data, 'service_uuids', []);

        $coupon = DB::transaction(function () use ($uuid, $data, $serviceUuidsProvided, $serviceUuids) {
            $coupon = $this->repository->updateByUuid($uuid, $data);
            if ($serviceUuidsProvided) {
                $coupon->services()->sync($this->resolveServiceIds($serviceUuids));
            }

            return $coupon;
        });
        $coupon = $this->find($coupon->uuid);

        $this->activityLog->log($actor, 'coupon.updated', "Coupon \"{$coupon->code}\" was updated", $coupon);

        return $coupon;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $coupon = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'coupon.deleted', "Coupon \"{$coupon->code}\" was deleted", $coupon);
    }

    public function restore(string $uuid, ?User $actor): Coupon
    {
        $this->repository->restoreByUuid($uuid);
        $coupon = $this->find($uuid);

        $this->activityLog->log($actor, 'coupon.restored', "Coupon \"{$coupon->code}\" was restored", $coupon);

        return $coupon;
    }

    public function validate(string $code, ?string $customerUuid, ?float $orderAmount): array
    {
        $coupon = $this->repository->findByCode($code);

        if (! $coupon) {
            return $this->rejection(null, 'This coupon code does not exist.');
        }

        if ($coupon->status !== CouponStatus::Active) {
            return $this->rejection($coupon, 'This coupon is not active.');
        }

        $now = Carbon::now();

        if ($coupon->starts_at && $now->lt($coupon->starts_at)) {
            return $this->rejection($coupon, 'This coupon is not active yet.');
        }

        if ($coupon->expires_at && $now->gt($coupon->expires_at)) {
            return $this->rejection($coupon, 'This coupon has expired.');
        }

        if ($coupon->usage_limit !== null && $coupon->usage_count >= $coupon->usage_limit) {
            return $this->rejection($coupon, 'This coupon has reached its usage limit.');
        }

        if ($orderAmount !== null && $coupon->min_amount !== null && $orderAmount < (float) $coupon->min_amount) {
            return $this->rejection($coupon, "A minimum order value of {$coupon->min_amount} is required for this coupon.");
        }

        if ($customerUuid && $coupon->per_customer_limit !== null) {
            $customer = $this->customerRepository->findByUuid($customerUuid)
                ?? throw (new ModelNotFoundException)->setModel(Customer::class, [$customerUuid]);

            if ($this->repository->countCustomerRedemptions($coupon->id, $customer->id) >= $coupon->per_customer_limit) {
                return $this->rejection($coupon, 'You have already used this coupon the maximum number of times.');
            }
        }

        return [
            'valid' => true,
            'reason' => null,
            'discount_amount' => $this->calculateDiscount($coupon, $orderAmount ?? 0.0),
            'coupon' => $coupon,
        ];
    }

    public function redeem(string $code, ?string $customerUuid, ?float $orderAmount): array
    {
        $result = $this->validate($code, $customerUuid, $orderAmount);

        if (! $result['valid']) {
            return $result;
        }

        /** @var Coupon $coupon */
        $coupon = $result['coupon'];
        $customerId = $customerUuid
            ? $this->customerRepository->findByUuid($customerUuid)?->id
            : null;

        DB::transaction(function () use ($coupon, $customerId, $orderAmount, $result): void {
            $this->repository->recordRedemption($coupon->id, $customerId, $orderAmount, $result['discount_amount']);
        });

        // Re-fetch so the returned `coupon.usage_count` reflects this
        // redemption rather than the pre-redemption snapshot validate()
        // fetched a moment earlier.
        $result['coupon'] = $this->find($coupon->uuid);

        return $result;
    }

    private function calculateDiscount(Coupon $coupon, float $orderAmount): float
    {
        $discount = $coupon->discount_type === DiscountType::Percentage
            ? $orderAmount * ((float) $coupon->discount_value / 100)
            : (float) $coupon->discount_value;

        if ($coupon->max_discount !== null) {
            $discount = min($discount, (float) $coupon->max_discount);
        }

        return round($discount, 2);
    }

    /** @return array{valid: bool, reason: string, discount_amount: null, coupon: ?Coupon} */
    private function rejection(?Coupon $coupon, string $reason): array
    {
        return ['valid' => false, 'reason' => $reason, 'discount_amount' => null, 'coupon' => $coupon];
    }

    /**
     * @param  string[]  $uuids
     * @return int[]
     */
    private function resolveServiceIds(array $uuids): array
    {
        if ($uuids === []) {
            return [];
        }

        return Service::query()->whereIn('uuid', $uuids)->pluck('id')->all();
    }
}
