<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Staff;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/** @mixin Staff */
class StaffResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'designation' => $this->designation,
            'experience_years' => $this->experience_years,
            'salary' => $this->salary !== null ? (float) $this->salary : null,
            'specialization' => $this->specialization,
            'working_hours_start' => $this->working_hours_start,
            'working_hours_end' => $this->working_hours_end,
            'photo_path' => $this->photo_path,
            'photo_url' => $this->photo_path ? Storage::disk('public')->url($this->photo_path) : null,
            'hired_at' => $this->hired_at,
            'status' => $this->status->value,
            'is_featured' => $this->is_featured,
            'display_order' => $this->display_order,
            'created_at' => $this->created_at,
            'branch' => $this->whenLoaded('branch', fn () => $this->branch ? new BranchSummaryResource($this->branch) : null),
            'services' => $this->whenLoaded('services', fn () => $this->services->map(fn ($service) => [
                'uuid' => $service->uuid,
                'name' => $service->name,
                'duration_minutes' => $service->duration_minutes,
            ])),
            'working_hours' => StaffWorkingHourResource::collection($this->whenLoaded('workingHours')),
        ];
    }
}
