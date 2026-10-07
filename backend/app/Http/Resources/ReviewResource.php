<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Review */
class ReviewResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'rating' => $this->rating,
            'comment' => $this->comment,
            'status' => $this->status->value,
            'admin_reply' => $this->admin_reply,
            'replied_at' => $this->replied_at,
            'customer' => $this->whenLoaded('customer', fn () => $this->customer ? [
                'uuid' => $this->customer->uuid,
                'name' => $this->customer->name,
                'phone' => $this->customer->phone,
                'email' => $this->customer->email,
            ] : null),
            'booking' => $this->whenLoaded('booking', fn () => $this->booking ? [
                'reference' => $this->booking->reference,
                'scheduled_at' => $this->booking->scheduled_at,
            ] : null),
            'service' => $this->whenLoaded('booking', fn () => $this->booking?->relationLoaded('service') && $this->booking->service ? [
                'uuid' => $this->booking->service->uuid,
                'name' => $this->booking->service->name,
            ] : null),
            'created_at' => $this->created_at,
            'deleted_at' => $this->deleted_at,
        ];
    }
}
