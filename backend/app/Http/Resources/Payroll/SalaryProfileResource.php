<?php

declare(strict_types=1);

namespace App\Http\Resources\Payroll;

use App\Models\StaffSalaryProfile;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin StaffSalaryProfile */
class SalaryProfileResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'effective_from' => $this->effective_from?->toDateString(),
            'salary_type' => $this->salary_type->value,
            'salary_type_label' => $this->salary_type->label(),
            'base_salary' => (float) $this->base_salary,
            'commission_basis' => $this->commission_basis?->value,
            'commission_basis_label' => $this->commission_basis?->label(),
            'commission_rate' => (float) $this->commission_rate,
            'incentive_type' => $this->incentive_type,
            'incentive_value' => (float) $this->incentive_value,
            'incentive_target' => (float) $this->incentive_target,
            'notes' => $this->notes,
            'services' => $this->whenLoaded('services', fn () => $this->services->map(fn ($s) => ['uuid' => $s->uuid, 'name' => $s->name])->values()),
            'created_by' => $this->whenLoaded('createdBy', fn () => $this->createdBy?->name),
            'created_at' => $this->created_at,
        ];
    }
}
