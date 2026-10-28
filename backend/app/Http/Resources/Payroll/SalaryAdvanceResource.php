<?php

declare(strict_types=1);

namespace App\Http\Resources\Payroll;

use App\Models\SalaryAdvance;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin SalaryAdvance */
class SalaryAdvanceResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'amount' => (float) $this->amount,
            'recovered_amount' => (float) $this->recovered_amount,
            'outstanding' => $this->outstanding(),
            'installment_amount' => $this->installment_amount !== null ? (float) $this->installment_amount : null,
            'issued_on' => $this->issued_on?->toDateString(),
            'payment_method' => $this->payment_method,
            'reason' => $this->reason,
            'status' => $this->status,
            'staff' => $this->whenLoaded('staff', fn () => ['uuid' => $this->staff->uuid, 'name' => $this->staff->name, 'designation' => $this->staff->designation]),
            'created_at' => $this->created_at,
        ];
    }
}
