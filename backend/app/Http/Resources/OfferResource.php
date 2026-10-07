<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/** @mixin \App\Models\Offer */
class OfferResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'discount_type' => $this->discount_type->value,
            'discount_value' => (float) $this->discount_value,
            'starts_at' => $this->starts_at,
            'ends_at' => $this->ends_at,
            'banner_image_path' => $this->banner_image_path,
            'banner_image_url' => $this->banner_image_path ? Storage::disk('public')->url($this->banner_image_path) : null,
            'thumbnail_path' => $this->thumbnail_path,
            'thumbnail_url' => $this->thumbnail_path ? Storage::disk('public')->url($this->thumbnail_path) : null,
            'coupon_code' => $this->coupon_code,
            'usage_limit' => $this->usage_limit,
            'usage_count' => $this->usage_count,
            'min_order_value' => $this->min_order_value !== null ? (float) $this->min_order_value : null,
            'status' => $this->status->value,
            // The one badge the UI actually renders — see Offer::availability().
            'availability' => $this->availability()->value,
            'is_featured' => $this->is_featured,
            'display_order' => $this->display_order,
            'cta_text' => $this->cta_text,
            'cta_url' => $this->cta_url,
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
