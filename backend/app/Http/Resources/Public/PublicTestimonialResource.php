<?php

declare(strict_types=1);

namespace App\Http\Resources\Public;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/**
 * @mixin \App\Models\Testimonial
 *
 * Deliberately exposes only the customer's name — TestimonialResource
 * (admin) also includes phone/email, which must never reach the public site.
 */
class PublicTestimonialResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'content' => $this->content,
            'image_path' => $this->image_path,
            'image_url' => $this->image_path ? Storage::disk('public')->url($this->image_path) : null,
            'rating' => $this->rating,
            'position' => $this->position,
            'is_featured' => $this->is_featured,
            'customer_name' => $this->whenLoaded('customer', fn () => $this->customer?->name),
        ];
    }
}
