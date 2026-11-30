<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin User */
class UserResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'role' => $this->role->value,
            'role_label' => $this->role->label(),
            'clinic_role' => $this->clinic_role,
            'is_active' => $this->is_active,
            'pos_tab_limit' => $this->pos_tab_limit,
            // A POS login that may also bill the skin clinic.
            'pos_clinic' => (bool) $this->pos_clinic,
            'pos_tab_limit_effective' => $this->pos_tab_limit ?? (int) config('pos.tabs.default', 3),
            'branch' => $this->whenLoaded('branch', fn () => $this->branch ? new BranchSummaryResource($this->branch) : null),
            'email_verified_at' => $this->email_verified_at,
            'last_login_at' => $this->last_login_at,
            'created_at' => $this->created_at,
        ];
    }
}
