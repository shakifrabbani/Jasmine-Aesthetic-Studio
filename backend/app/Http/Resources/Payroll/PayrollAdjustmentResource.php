<?php

declare(strict_types=1);

namespace App\Http\Resources\Payroll;

use App\Models\PayrollAdjustment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin PayrollAdjustment */
class PayrollAdjustmentResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'period' => $this->period,
            'kind' => $this->kind->value,
            'category' => $this->category,
            'amount' => (float) $this->amount,
            'reason' => $this->reason,
            'in_payroll' => $this->payroll_id !== null,
            'staff' => $this->whenLoaded('staff', fn () => ['uuid' => $this->staff->uuid, 'name' => $this->staff->name]),
            'created_by' => $this->whenLoaded('createdBy', fn () => $this->createdBy?->name),
            'created_at' => $this->created_at,
        ];
    }
}
