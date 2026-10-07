<?php

declare(strict_types=1);

namespace App\Http\Resources\Public;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin \App\Models\Review
 *
 * Deliberately exposes only the customer's name — their phone (required at
 * submission to find-or-create the Customer) must never reach the public
 * site, same rule PublicTestimonialResource follows.
 */
class PublicReviewResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'rating' => $this->rating,
            'comment' => $this->comment,
            'customer_name' => $this->whenLoaded('customer', fn () => $this->customer?->name),
            'created_at' => $this->created_at,
        ];
    }
}
