<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Invoice;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Invoice */
class InvoiceResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'invoice_number' => $this->invoice_number,
            'source' => $this->source->value,
            'source_label' => $this->source->label(),
            'issue_date' => $this->issue_date,
            'due_date' => $this->due_date,
            'subtotal' => (float) $this->subtotal,
            'discount_amount' => (float) $this->discount_amount,
            'tax_amount' => (float) $this->tax_amount,
            'total' => (float) $this->total,
            'paid_amount' => (float) $this->paid_amount,
            'remaining_amount' => $this->remainingAmount(),
            'payment_status' => $this->payment_status->value,
            'payment_status_label' => $this->payment_status->label(),
            'payment_method' => $this->payment_method,
            'is_overdue' => $this->isOverdue(),
            'notes' => $this->notes,
            'sent_at' => $this->sent_at,
            'is_voided' => $this->isVoided(),
            'voided_at' => $this->voided_at,
            'void_reason' => $this->void_reason,
            'voided_by' => $this->whenLoaded('voidedBy', fn () => $this->voidedBy?->name),
            'branch' => $this->whenLoaded('branch', fn () => $this->branch ? new BranchSummaryResource($this->branch) : null),
            'customer' => $this->whenLoaded('customer', fn () => $this->customer ? [
                'uuid' => $this->customer->uuid,
                'name' => $this->customer->name,
                'phone' => $this->customer->phone,
                'email' => $this->customer->email,
            ] : null),
            // The name as it was when the bill was issued (a snapshot), so a
            // reprint names the same person after a rename or departure.
            'served_by' => $this->staff_name !== null ? ['name' => $this->staff_name] : null,
            // Rung up while the till was offline, and why it needs an admin's look.
            'offline_recorded_at' => $this->offline_recorded_at,
            'review_reason' => $this->review_reason,
            'coupon' => $this->coupon_code !== null ? [
                'code' => $this->coupon_code,
                'discount_amount' => (float) $this->discount_amount,
            ] : null,
            'booking' => $this->whenLoaded('booking', fn () => $this->booking ? [
                'uuid' => $this->booking->uuid,
                'reference' => $this->booking->reference,
            ] : null),
            'items' => InvoiceItemResource::collection($this->whenLoaded('items')),
            'payments' => PaymentResource::collection($this->whenLoaded('payments')),
            'created_at' => $this->created_at,
            'deleted_at' => $this->deleted_at,
        ];
    }
}
