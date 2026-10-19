<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\InvoiceItem */
class InvoiceItemResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'description' => $this->description,
            'quantity' => $this->quantity,
            'unit_price' => (float) $this->unit_price,
            // The menu price when it was sold — differs from unit_price only
            // for an open-price item priced at the till. Null on older bills.
            'list_price' => $this->list_price !== null ? (float) $this->list_price : null,
            'amount' => (float) $this->amount,
            // The service/deal this line was rung up from, when it's still
            // linked — lets the admin invoice form re-select it on edit. Null
            // for ad-hoc free-text lines or a since-deleted service.
            'service' => $this->whenLoaded('service', fn () => $this->service ? [
                'uuid' => $this->service->uuid,
                'name' => $this->service->name,
                'category' => $this->service->category,
            ] : null),
        ];
    }
}
