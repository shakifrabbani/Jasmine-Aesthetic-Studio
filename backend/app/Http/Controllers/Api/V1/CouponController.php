<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Coupon\StoreCouponRequest;
use App\Http\Requests\Coupon\UpdateCouponRequest;
use App\Http\Requests\Coupon\ValidateCouponRequest;
use App\Http\Resources\CouponRedemptionResource;
use App\Http\Resources\CouponResource;
use App\Models\Coupon;
use App\Services\Interfaces\CouponServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CouponController extends Controller
{
    public function __construct(private readonly CouponServiceInterface $coupons) {}

    public function index(): JsonResponse
    {
        $this->authorize('viewAny', Coupon::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(CouponResource::collection($this->coupons->list($perPage)), 'Coupons retrieved successfully.');
    }

    public function trashed(): JsonResponse
    {
        $this->authorize('viewAny', Coupon::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(CouponResource::collection($this->coupons->trashed($perPage)), 'Trashed coupons retrieved successfully.');
    }

    public function show(string $coupon): JsonResponse
    {
        $found = $this->coupons->find($coupon);
        $this->authorize('view', $found);

        return $this->success(new CouponResource($found), 'Coupon retrieved successfully.');
    }

    public function store(StoreCouponRequest $request): JsonResponse
    {
        $this->authorize('create', Coupon::class);
        $coupon = $this->coupons->create($request->validated(), $request->user());

        return $this->created(new CouponResource($coupon), 'Coupon created successfully.');
    }

    public function update(UpdateCouponRequest $request, string $coupon): JsonResponse
    {
        $this->authorize('update', $this->coupons->find($coupon));
        $updated = $this->coupons->update($coupon, $request->validated(), $request->user());

        return $this->success(new CouponResource($updated), 'Coupon updated successfully.');
    }

    public function destroy(Request $request, string $coupon): JsonResponse
    {
        $this->authorize('delete', $this->coupons->find($coupon));
        $this->coupons->delete($coupon, $request->user());

        return $this->deleted('Coupon deleted successfully.');
    }

    public function restore(Request $request, string $coupon): JsonResponse
    {
        $this->authorize('restore', $this->coupons->find($coupon, withTrashed: true));
        $restored = $this->coupons->restore($coupon, $request->user());

        return $this->success(new CouponResource($restored), 'Coupon restored successfully.');
    }

    /**
     * Dry-run check — "is this code usable right now" — records nothing.
     * Both a usable and an unusable coupon are a *successful* answer to that
     * question, so this returns 200 either way; `data.valid` carries the
     * verdict rather than the HTTP status.
     */
    public function validateCoupon(ValidateCouponRequest $request): JsonResponse
    {
        $this->authorize('viewAny', Coupon::class);
        $result = $this->coupons->validate(
            $request->validated('code'),
            $request->validated('customer_uuid'),
            $request->validated('order_amount'),
        );

        return $this->success($this->formatResult($result), 'Coupon checked.');
    }

    /**
     * Every use of the coupon — which bill, client and branch, how much it
     * took off, and whether that bill was later voided (use given back).
     * There is deliberately no "redeem" endpoint: a coupon is only ever used
     * up by a bill, inside its checkout (PosService).
     */
    public function redemptions(string $coupon): JsonResponse
    {
        $this->authorize('viewAny', Coupon::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(
            CouponRedemptionResource::collection($this->coupons->redemptions($coupon, $perPage)),
            'Coupon redemptions retrieved successfully.',
        );
    }

    private function formatResult(array $result): array
    {
        return [
            'valid' => $result['valid'],
            'reason' => $result['reason'],
            'discount_amount' => $result['discount_amount'],
            'coupon' => $result['coupon'] ? new CouponResource($result['coupon']) : null,
        ];
    }
}
