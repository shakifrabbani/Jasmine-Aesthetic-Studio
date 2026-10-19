<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\CouponStatus;
use App\Enums\DiscountType;
use App\Models\Branch;
use App\Models\Coupon;
use App\Models\CouponRedemption;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Service;
use App\Models\User;
use App\Repositories\Interfaces\CouponRepositoryInterface;
use App\Repositories\Interfaces\CustomerRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\CouponServiceInterface;
use App\Support\BranchContext;
use App\Support\Money;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Coupons are the only way a bill is discounted. The Super Admin makes the
 * salon's coupons (every branch, or chosen branches); a Branch Admin makes
 * their own branch's, usable only there, and sees the salon's coupons that
 * reach their branch without being able to change them. Bills at the till
 * use them up.
 *
 * One set of rules (problem()) and one discount formula (discountFor())
 * serve the admin's dry-run check, the till's preview and the checkout
 * itself, so what the till shows is what the bill charges. A checkout
 * claims the coupon with its row locked and records the use with a
 * conditional increment, both inside the sale's transaction: two tills can
 * never both use the last use of a coupon, and a sale that fails uses
 * nothing. Voiding the bill gives the use back.
 */
final class CouponService implements CouponServiceInterface
{
    public function __construct(
        private readonly CouponRepositoryInterface $repository,
        private readonly CustomerRepositoryInterface $customerRepository,
        private readonly ActivityLogServiceInterface $activityLog,
        private readonly BranchContext $branchContext,
    ) {}

    public function list(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginate($perPage, ['*'], $this->pinnedBranchId());
    }

    public function trashed(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginateTrashed($perPage, $this->pinnedBranchId());
    }

    public function find(string $uuid, bool $withTrashed = false): Coupon
    {
        $coupon = $this->repository->findByUuid($uuid, $withTrashed);

        // A Branch Admin never sees another branch's coupons.
        if (! $coupon || ! $this->visibleHere($coupon)) {
            throw (new ModelNotFoundException)->setModel(Coupon::class, [$uuid]);
        }

        return $coupon;
    }

    public function create(array $data, ?User $actor): Coupon
    {
        $data['code'] = $this->normalizeCode($data['code']);
        $serviceUuids = Arr::pull($data, 'service_uuids', []);
        $branchUuids = Arr::pull($data, 'branch_uuids', []);

        // A Branch Admin's coupon is their branch's, and works only there.
        $data['branch_id'] = $this->pinnedBranchId();
        if ($data['branch_id'] !== null) {
            $branchUuids = [$this->branchContext->branch()->uuid];
        }

        $coupon = DB::transaction(function () use ($data, $serviceUuids, $branchUuids) {
            /** @var Coupon $coupon */
            $coupon = $this->repository->create($data);
            $coupon->services()->sync($this->resolveServiceIds($serviceUuids));
            $coupon->branches()->sync($this->resolveBranchIds($branchUuids));

            return $coupon;
        });
        $coupon = $this->find($coupon->uuid);

        $this->activityLog->log($actor, 'coupon.created', "New coupon \"{$coupon->code}\" created", $coupon);

        return $coupon;
    }

    public function update(string $uuid, array $data, ?User $actor): Coupon
    {
        $data['code'] = $this->normalizeCode($data['code']);
        $serviceUuidsProvided = array_key_exists('service_uuids', $data);
        $serviceUuids = Arr::pull($data, 'service_uuids', []);
        $branchUuidsProvided = array_key_exists('branch_uuids', $data);
        $branchUuids = Arr::pull($data, 'branch_uuids', []);
        unset($data['branch_id']);
        // A branch's own coupon stays limited to that branch.
        if ($this->pinnedBranchId() !== null) {
            $branchUuidsProvided = true;
            $branchUuids = [$this->branchContext->branch()->uuid];
        }

        $coupon = DB::transaction(function () use ($uuid, $data, $serviceUuidsProvided, $serviceUuids, $branchUuidsProvided, $branchUuids) {
            $coupon = $this->repository->updateByUuid($uuid, $data);
            if ($serviceUuidsProvided) {
                $coupon->services()->sync($this->resolveServiceIds($serviceUuids));
            }
            if ($branchUuidsProvided) {
                $coupon->branches()->sync($this->resolveBranchIds($branchUuids));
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

    public function redemptions(string $uuid, int $perPage = 15): LengthAwarePaginator
    {
        $coupon = $this->find($uuid, withTrashed: true);
        $branchId = $this->pinnedBranchId();

        return CouponRedemption::query()
            ->where('coupon_id', $coupon->getKey())
            // A Branch Admin sees the uses at their own branch.
            ->when($branchId, fn ($query, $id) => $query->where('branch_id', $id))
            ->with(['customer:id,uuid,name,phone', 'invoice:id,uuid,invoice_number', 'branch:id,uuid,name,code'])
            ->latest('redeemed_at')
            ->latest('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    /** The branch a Branch Admin (or a till) is pinned to; null for the Super Admin. */
    private function pinnedBranchId(): ?int
    {
        return $this->branchContext->isLocked() ? $this->branchContext->id() : null;
    }

    private function visibleHere(Coupon $coupon): bool
    {
        $branchId = $this->pinnedBranchId();
        if ($branchId === null || $coupon->branch_id === $branchId) {
            return true;
        }

        return $coupon->branch_id === null && ($coupon->branches->isEmpty() || $coupon->branches->contains($branchId));
    }

    public function validate(string $code, ?string $customerUuid, ?float $orderAmount): array
    {
        $coupon = $this->repository->findByCode($this->normalizeCode($code));

        if (! $coupon) {
            return $this->rejection(null, 'This coupon code does not exist.');
        }

        $customer = null;
        if ($customerUuid) {
            $customer = $this->customerRepository->findByUuid($customerUuid)
                ?? throw (new ModelNotFoundException)->setModel(Customer::class, [$customerUuid]);
        }

        $amount = $orderAmount ?? 0.0;
        if ($problem = $this->problem($coupon, $this->branchContext->branch(), $customer, $amount)) {
            return $this->rejection($coupon, $problem);
        }

        return ['valid' => true, 'reason' => null, 'discount_amount' => $this->discountFor($coupon, $amount), 'coupon' => $coupon];
    }

    public function quoteForBill(string $code, Branch $branch, ?Customer $customer, array $lines): array
    {
        $coupon = $this->repository->findByCode($this->normalizeCode($code));

        if (! $coupon) {
            return $this->rejection(null, 'This coupon code does not exist.');
        }

        $result = $this->check($coupon, $branch, $customer, $lines);

        return $result['reason'] !== null
            ? $this->rejection($coupon, $result['reason'])
            : ['valid' => true, 'reason' => null, 'discount_amount' => $result['discount'], 'coupon' => $coupon];
    }

    public function claimForBill(string $code, Branch $branch, ?Customer $customer, array $lines): array
    {
        $id = $this->repository->findByCode($this->normalizeCode($code))?->getKey();

        // Locked until the sale commits or rolls back: every other till
        // claiming this coupon waits here, then sees this sale's use.
        /** @var Coupon|null $coupon */
        $coupon = $id ? Coupon::query()->with('services:id', 'branches:id')->whereKey($id)->lockForUpdate()->first() : null;

        if (! $coupon) {
            throw ValidationException::withMessages(['coupon_code' => ['This coupon code does not exist.']]);
        }

        $result = $this->check($coupon, $branch, $customer, $lines, current: true);
        if ($result['reason'] !== null) {
            throw ValidationException::withMessages(['coupon_code' => [$result['reason']]]);
        }

        return ['coupon' => $coupon, 'discount' => $result['discount']];
    }

    public function recordForInvoice(Coupon $coupon, Invoice $invoice, Customer $customer, float $orderAmount, float $discount): void
    {
        // The use is only counted if a use is still left — a second guard
        // under the row lock, which holds even where locking is a no-op.
        $counted = Coupon::query()
            ->whereKey($coupon->getKey())
            ->where(fn ($query) => $query->whereNull('usage_limit')->orWhereColumn('usage_count', '<', 'usage_limit'))
            ->increment('usage_count');

        if ($counted === 0) {
            throw ValidationException::withMessages(['coupon_code' => ['This coupon has reached its usage limit.']]);
        }

        CouponRedemption::query()->create([
            'coupon_id' => $coupon->getKey(),
            'customer_id' => $customer->getKey(),
            'invoice_id' => $invoice->getKey(),
            'branch_id' => $invoice->branch_id,
            'order_amount' => $orderAmount,
            'discount_applied' => $discount,
            'status' => CouponRedemption::STATUS_REDEEMED,
            'redeemed_at' => Carbon::now(),
        ]);
    }

    public function releaseForInvoice(Invoice $invoice): void
    {
        $redemption = CouponRedemption::query()
            ->where('invoice_id', $invoice->getKey())
            ->where('status', CouponRedemption::STATUS_REDEEMED)
            ->lockForUpdate()
            ->first();

        if (! $redemption) {
            return;
        }

        $redemption->update(['status' => CouponRedemption::STATUS_REVERSED, 'reversed_at' => Carbon::now()]);
        Coupon::withTrashed()->whereKey($redemption->coupon_id)->where('usage_count', '>', 0)->decrement('usage_count');
    }

    /**
     * Whether $coupon can be used on these bill lines, and what it takes off.
     *
     * $current: the checkout's check, under the coupon's row lock — reads
     * this client's uses as committed now, not from an older snapshot.
     *
     * @param  array<int, array{service_id: ?int, amount: float}>  $lines
     * @return array{reason: ?string, discount: float}
     */
    private function check(Coupon $coupon, Branch $branch, ?Customer $customer, array $lines, bool $current = false): array
    {
        $subtotal = round(array_sum(array_column($lines, 'amount')), 2);

        if ($problem = $this->problem($coupon, $branch, $customer, $subtotal, $current)) {
            return ['reason' => $problem, 'discount' => 0.0];
        }

        // A coupon tied to particular services discounts only those lines.
        $serviceIds = $coupon->services->modelKeys();
        $eligible = $serviceIds === []
            ? $subtotal
            : round(array_sum(array_map(
                fn (array $line) => in_array($line['service_id'], $serviceIds, true) ? $line['amount'] : 0.0,
                $lines,
            )), 2);

        if ($eligible <= 0) {
            return ['reason' => "Coupon {$coupon->code} doesn't apply to anything on this bill.", 'discount' => 0.0];
        }

        return ['reason' => null, 'discount' => $this->discountFor($coupon, $eligible)];
    }

    /** Why $coupon can't be used right now, or null when it can. Times are salon-local (config app.timezone). */
    private function problem(Coupon $coupon, ?Branch $branch, ?Customer $customer, float $orderAmount, bool $current = false): ?string
    {
        $now = Carbon::now();

        return match (true) {
            $coupon->status !== CouponStatus::Active => 'This coupon is not active.',
            $coupon->starts_at !== null && $now->lt($coupon->starts_at) => 'This coupon is not active yet.',
            $coupon->expires_at !== null && $now->gt($coupon->expires_at) => 'This coupon has expired.',
            $coupon->usage_limit !== null && $coupon->usage_count >= $coupon->usage_limit => $coupon->usage_limit === 1
                ? 'This coupon has already been used.'
                : 'This coupon has reached its usage limit.',
            $branch !== null && $coupon->branches->isNotEmpty() && ! $coupon->branches->contains($branch->getKey()) => "This coupon can't be used at {$branch->name}.",
            $coupon->min_amount !== null && $orderAmount < (float) $coupon->min_amount => 'This coupon needs a bill of at least '.Money::format($coupon->min_amount).'.',
            $customer !== null && $coupon->per_customer_limit !== null
                && $this->repository->countCustomerRedemptions($coupon->getKey(), $customer->getKey(), $current) >= $coupon->per_customer_limit => 'This client has already used this coupon the maximum number of times.',
            default => null,
        };
    }

    /** Percentage (capped by max_discount) or fixed — never more than the amount it applies to. Rounded to the cent. */
    private function discountFor(Coupon $coupon, float $amount): float
    {
        $discount = $coupon->discount_type === DiscountType::Percentage
            ? $amount * ((float) $coupon->discount_value / 100)
            : (float) $coupon->discount_value;

        if ($coupon->max_discount !== null) {
            $discount = min($discount, (float) $coupon->max_discount);
        }

        return round(min(max(0.0, $discount), $amount), 2);
    }

    /** @return array{valid: bool, reason: string, discount_amount: null, coupon: ?Coupon} */
    private function rejection(?Coupon $coupon, string $reason): array
    {
        return ['valid' => false, 'reason' => $reason, 'discount_amount' => null, 'coupon' => $coupon];
    }

    private function normalizeCode(string $code): string
    {
        return strtoupper(trim($code));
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

    /**
     * @param  string[]  $uuids
     * @return int[]
     */
    private function resolveBranchIds(array $uuids): array
    {
        if ($uuids === []) {
            return [];
        }

        return Branch::query()->whereIn('uuid', $uuids)->pluck('id')->all();
    }
}
