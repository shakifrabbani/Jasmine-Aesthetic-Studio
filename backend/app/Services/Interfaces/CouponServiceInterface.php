<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Branch;
use App\Models\Coupon;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\User;
use Illuminate\Pagination\LengthAwarePaginator;

interface CouponServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function trashed(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid, bool $withTrashed = false): Coupon;

    public function create(array $data, ?User $actor): Coupon;

    public function update(string $uuid, array $data, ?User $actor): Coupon;

    public function delete(string $uuid, ?User $actor): void;

    public function restore(string $uuid, ?User $actor): Coupon;

    /** A coupon's uses, newest first — each with its bill, client and branch. */
    public function redemptions(string $uuid, int $perPage = 15): LengthAwarePaginator;

    /**
     * Dry-run — checks dates/limits/minimum amount but records nothing.
     *
     * @return array{valid: bool, reason: ?string, discount_amount: ?float, coupon: ?Coupon}
     */
    public function validate(string $code, ?string $customerUuid, ?float $orderAmount): array;

    /**
     * The till's preview: would $code apply to a bill of these lines at this
     * branch, and for how much. Records nothing.
     *
     * @param  array<int, array{service_id: ?int, amount: float}>  $lines
     * @return array{valid: bool, reason: ?string, discount_amount: ?float, coupon: ?Coupon}
     */
    public function quoteForBill(string $code, Branch $branch, ?Customer $customer, array $lines): array;

    /**
     * Checkout: locks the coupon row for the rest of the sale's transaction
     * and re-checks it. Throws a ValidationException (coupon_code) when it
     * can't be used.
     *
     * @param  array<int, array{service_id: ?int, amount: float}>  $lines
     * @return array{coupon: Coupon, discount: float}
     */
    public function claimForBill(string $code, Branch $branch, ?Customer $customer, array $lines): array;

    /** Counts the use against the coupon and logs it against the bill — inside the sale's transaction, after claimForBill(). */
    public function recordForInvoice(Coupon $coupon, Invoice $invoice, Customer $customer, float $orderAmount, float $discount): void;

    /** A voided bill gives its coupon use back (the redemption is kept, marked reversed). No-op without one. */
    public function releaseForInvoice(Invoice $invoice): void;
}
