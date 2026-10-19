<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Payment */
class PaymentResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'amount' => (float) $this->amount,
            'method' => $this->method->value,
            'method_label' => $this->method->label(),
            'reference' => $this->reference,
            'paid_at' => $this->paid_at,
            'received_at' => $this->received_at,
            'status' => $this->status->value,
            'refunded_at' => $this->refunded_at,
            'notes' => $this->notes,
            'branch' => $this->whenLoaded('branch', fn () => $this->branch ? new BranchSummaryResource($this->branch) : null),
            'invoice' => $this->whenLoaded('invoice', fn () => $this->invoice ? [
                'uuid' => $this->invoice->uuid,
                'invoice_number' => $this->invoice->invoice_number,
            ] : null),
            'customer' => $this->whenLoaded('customer', fn () => $this->customer ? [
                'uuid' => $this->customer->uuid,
                'name' => $this->customer->name,
            ] : null),
            'created_at' => $this->created_at,
        ];
    }
}
