<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Carbon;

/** @mixin \App\Models\Coupon */
class CouponResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'code' => $this->code,
            'discount_type' => $this->discount_type->value,
            'discount_value' => (float) $this->discount_value,
            'min_amount' => $this->min_amount !== null ? (float) $this->min_amount : null,
            'max_discount' => $this->max_discount !== null ? (float) $this->max_discount : null,
            'starts_at' => $this->starts_at,
            'expires_at' => $this->expires_at,
            'usage_limit' => $this->usage_limit,
            'usage_count' => $this->usage_count,
            'per_customer_limit' => $this->per_customer_limit,
            'status' => $this->status->value,
            'is_expired' => (bool) ($this->expires_at && Carbon::now()->gt($this->expires_at)),
            'applicable_services' => $this->whenLoaded('services', fn () => $this->services->map(fn ($s) => [
                'uuid' => $s->uuid,
                'name' => $s->name,
            ])),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
            'deleted_at' => $this->deleted_at,
        ];
    }
}
