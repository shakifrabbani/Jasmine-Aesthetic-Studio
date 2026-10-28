<?php

declare(strict_types=1);

namespace App\Http\Resources\Payroll;

use App\Models\PayrollPayment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/** @mixin PayrollPayment */
class PayrollPaymentResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'amount' => (float) $this->amount,
            'method' => $this->method->value,
            'method_label' => $this->method->label(),
            'paid_on' => $this->paid_on?->toDateString(),
            'reference' => $this->reference,
            'notes' => $this->notes,
            'receipt_url' => $this->receipt_path ? Storage::disk('public')->url($this->receipt_path) : null,
            'status' => $this->status,
            'reversed_at' => $this->reversed_at,
            'reverse_reason' => $this->reverse_reason,
            'payroll' => $this->whenLoaded('payroll', fn () => ['uuid' => $this->payroll->uuid, 'period' => $this->payroll->period, 'net_payable' => (float) $this->payroll->net_payable, 'paid_amount' => (float) $this->payroll->paid_amount, 'remaining_balance' => $this->payroll->remaining(), 'payment_status' => $this->payroll->payment_status->value]),
            'staff' => $this->whenLoaded('staff', fn () => ['uuid' => $this->staff->uuid, 'name' => $this->staff->name]),
            'created_by' => $this->whenLoaded('createdBy', fn () => $this->createdBy?->name),
            'created_at' => $this->created_at,
        ];
    }
}
