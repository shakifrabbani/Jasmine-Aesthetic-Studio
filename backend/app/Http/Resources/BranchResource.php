<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Branch;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Branch */
class BranchResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'name' => $this->name,
            'code' => $this->code,
            'slug' => $this->slug,
            'phone' => $this->phone,
            'email' => $this->email,
            'address' => $this->address,
            'city' => $this->city,
            'map_url' => $this->map_url,
            'business_hours' => $this->business_hours,
            'uses_default_hours' => empty($this->business_hours),
            'receipt_footer' => $this->receipt_footer,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'display_order' => $this->display_order,
            'staff_count' => $this->whenCounted('staff'),
            'admins_count' => $this->whenCounted('admins'),
            'active_admins_count' => $this->whenCounted('active_admins_count'),
            'created_at' => $this->created_at,
            'deleted_at' => $this->deleted_at,
        ];
    }
}
