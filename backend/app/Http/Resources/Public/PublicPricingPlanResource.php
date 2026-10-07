<?php

declare(strict_types=1);

namespace App\Http\Resources\Public;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\PricingPlan */
class PublicPricingPlanResource extends JsonResource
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
            'is_featured' => $this->is_featured,
        ];
    }
}
