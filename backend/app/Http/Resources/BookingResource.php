<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Booking;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Booking */
class BookingResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'reference' => $this->reference,
            'branch' => $this->whenLoaded('branch', fn () => $this->branch ? new BranchSummaryResource($this->branch) : null),
            'scheduled_at' => $this->scheduled_at,
            'ends_at' => $this->ends_at,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'price' => (float) $this->price,
            'payment_status' => $this->payment_status->value,
            'payment_method' => $this->payment_method,
            'paid_at' => $this->paid_at,
            'invoice_number' => $this->invoice_number,
            'reminder_sent_at' => $this->reminder_sent_at,
            'notes' => $this->notes,
            'customer' => $this->whenLoaded('customer', fn () => [
                'uuid' => $this->customer->uuid,
                'name' => $this->customer->name,
                'phone' => $this->customer->phone,
            ]),
            'staff' => $this->whenLoaded('staff', fn () => $this->staff ? [
                'uuid' => $this->staff->uuid,
                'name' => $this->staff->name,
            ] : null),
            'service' => $this->whenLoaded('service', fn () => [
                'uuid' => $this->service->uuid,
                'name' => $this->service->name,
            ]),
        ];
    }
}
