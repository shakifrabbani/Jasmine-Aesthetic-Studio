<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\CouponRedemption;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin CouponRedemption */
class CouponRedemptionResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'status' => $this->status,
            'order_amount' => $this->order_amount !== null ? (float) $this->order_amount : null,
            'discount_applied' => (float) $this->discount_applied,
            'redeemed_at' => $this->redeemed_at,
            'reversed_at' => $this->reversed_at,
            'invoice' => $this->whenLoaded('invoice', fn () => $this->invoice ? [
                'uuid' => $this->invoice->uuid,
                'invoice_number' => $this->invoice->invoice_number,
            ] : null),
            'customer' => $this->whenLoaded('customer', fn () => $this->customer ? [
                'uuid' => $this->customer->uuid,
                'name' => $this->customer->name,
                'phone' => $this->customer->phone,
            ] : null),
            'branch' => $this->whenLoaded('branch', fn () => $this->branch ? [
                'uuid' => $this->branch->uuid,
                'name' => $this->branch->name,
                'code' => $this->branch->code,
            ] : null),
        ];
    }
}
