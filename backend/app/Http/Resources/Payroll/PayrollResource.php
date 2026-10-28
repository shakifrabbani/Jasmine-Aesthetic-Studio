<?php

declare(strict_types=1);

namespace App\Http\Resources\Payroll;

use App\Models\Payroll;
use App\Models\PayrollItem;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Payroll */
class PayrollResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'period' => $this->period,
            'period_start' => $this->period_start?->toDateString(),
            'period_end' => $this->period_end?->toDateString(),
            'staff' => $this->whenLoaded('staff', fn () => [
                'uuid' => $this->staff->uuid,
                'code' => strtoupper(substr($this->staff->uuid, 0, 8)),
                'name' => $this->staff->name,
                'designation' => $this->staff->designation,
            ]),
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'payment_status' => $this->payment_status->value,
            'payment_status_label' => $this->payment_status->label(),
            'salary_type' => $this->salary_type->value,
            'salary_type_label' => $this->salary_type->label(),
            'base_amount' => (float) $this->base_amount,
            'commission_amount' => (float) $this->commission_amount,
            'incentive_amount' => (float) $this->incentive_amount,
            'other_earnings' => (float) $this->other_earnings,
            'gross_amount' => (float) $this->gross_amount,
            'advance_recovery' => (float) $this->advance_recovery,
            'other_deductions' => (float) $this->other_deductions,
            'total_deductions' => (float) $this->total_deductions,
            'total_incentives' => round((float) $this->commission_amount + (float) $this->incentive_amount + (float) $this->other_earnings, 2),
            'net_payable' => (float) $this->net_payable,
            'paid_amount' => (float) $this->paid_amount,
            'remaining_balance' => $this->remaining(),
            'notes' => $this->notes,
            'rule_snapshot' => $this->rule_snapshot,
            'items' => $this->whenLoaded('items', fn () => $this->items->map(fn (PayrollItem $item) => [
                'type' => $item->type,
                'description' => $item->description,
                'amount' => (float) $item->amount,
                'subtracts' => in_array($item->type, [...PayrollItem::DEDUCTION_TYPES, 'clawback'], true),
                'meta' => $item->meta,
            ])->values()),
            'payments' => $this->whenLoaded('payments', fn () => PayrollPaymentResource::collection($this->payments)),
            'generated_by' => $this->whenLoaded('generatedBy', fn () => $this->generatedBy?->name),
            'approved_by' => $this->whenLoaded('approvedBy', fn () => $this->approvedBy?->name),
            'approved_at' => $this->approved_at,
            'voided_at' => $this->voided_at,
            'void_reason' => $this->void_reason,
            'created_at' => $this->created_at,
        ];
    }
}
