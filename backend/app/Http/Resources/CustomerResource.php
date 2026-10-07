<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/** @mixin \App\Models\Customer */
class CustomerResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'name' => $this->name,
            'phone' => $this->phone,
            'email' => $this->email,
            'profile_image_path' => $this->profile_image_path,
            'profile_image_url' => $this->profile_image_path ? Storage::disk('public')->url($this->profile_image_path) : null,
            'date_of_birth' => $this->date_of_birth,
            'gender' => $this->gender,
            'address' => $this->address,
            'city' => $this->city,
            'notes' => $this->notes,
            'membership_tier' => $this->membership_tier->value,
            'reward_points' => $this->reward_points,
            'status' => $this->status->value,
            'bookings_count' => $this->whenNotNull($this->bookings_count),
            'total_spent' => $this->whenNotNull($this->total_spent === null ? null : (float) $this->total_spent),
            'created_at' => $this->created_at,
        ];
    }
}
