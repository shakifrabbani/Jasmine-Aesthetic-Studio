<?php

declare(strict_types=1);

namespace App\Http\Resources\Public;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/**
 * @mixin \App\Models\Staff
 *
 * Deliberately omits email/phone/salary/hired_at — those are HR-internal,
 * StaffResource (admin) exposes them but the public team page must not.
 */
class PublicStaffResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'name' => $this->name,
            'designation' => $this->designation,
            'experience_years' => $this->experience_years,
            'specialization' => $this->specialization,
            'photo_path' => $this->photo_path,
            'photo_url' => $this->photo_path ? Storage::disk('public')->url($this->photo_path) : null,
            'is_featured' => $this->is_featured,
        ];
    }
}
