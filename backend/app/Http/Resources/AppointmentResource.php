<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Booking;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Booking */
class AppointmentResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'reference' => $this->reference,
            'scheduled_at' => $this->scheduled_at,
            'ends_at' => $this->ends_at,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'price' => (float) $this->price,
            'notes' => $this->notes,
            'payment_status' => $this->payment_status->value,
            'payment_method' => $this->payment_method,
            'paid_at' => $this->paid_at,
            // The number printed on the bill once the appointment is on one;
            // the booking's own legacy number only when it never was.
            'invoice_number' => ($this->relationLoaded('bill') ? $this->bill?->invoice_number : null) ?? $this->invoice_number,
            'reminder_sent_at' => $this->reminder_sent_at,
            'branch' => $this->whenLoaded('branch', fn () => $this->branch ? new BranchSummaryResource($this->branch) : null),
            'customer' => $this->whenLoaded('customer', fn () => $this->customer ? [
                'uuid' => $this->customer->uuid,
                'name' => $this->customer->name,
                'phone' => $this->customer->phone,
                'email' => $this->customer->email,
            ] : null),
            'staff' => $this->whenLoaded('staff', fn () => $this->staff ? [
                'uuid' => $this->staff->uuid,
                'name' => $this->staff->name,
            ] : null),
            'service' => $this->whenLoaded('service', fn () => $this->service ? [
                'uuid' => $this->service->uuid,
                'name' => $this->service->name,
                'duration_minutes' => $this->service->duration_minutes,
            ] : null),
            'created_at' => $this->created_at,
        ];
    }
}
