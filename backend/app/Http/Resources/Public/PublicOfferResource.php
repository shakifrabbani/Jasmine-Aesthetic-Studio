<?php

declare(strict_types=1);

namespace App\Http\Resources\Public;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/** @mixin \App\Models\Offer */
class PublicOfferResource extends JsonResource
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
            'cta_text' => $this->cta_text,
            'cta_url' => $this->cta_url,
        ];
    }
}
