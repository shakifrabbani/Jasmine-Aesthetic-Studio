<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\PricingPlan */
class PricingPlanResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'name' => $this->name,
            'slug' => $this->slug,
            'short_description' => $this->short_description,
            'description' => $this->description,
            'price' => (float) $this->price,
            'billing_period' => $this->billing_period->value,
            'currency' => $this->currency,
            'features' => $this->features ?? [],
            'is_popular' => $this->is_popular,
            'badge_text' => $this->badge_text,
            'cta_text' => $this->cta_text,
            'cta_url' => $this->cta_url,
            'display_order' => $this->display_order,
            'status' => $this->status->value,
            'is_featured' => $this->is_featured,
            'seo_title' => $this->seo_title,
            'seo_description' => $this->seo_description,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
            'deleted_at' => $this->deleted_at,
        ];
    }
}
