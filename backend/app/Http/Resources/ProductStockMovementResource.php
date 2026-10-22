<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\ProductStockMovement;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin ProductStockMovement */
class ProductStockMovementResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'type' => $this->type->value,
            'type_label' => $this->type->label(),
            'quantity_change' => $this->quantity_change,
            'balance_after' => $this->balance_after,
            'note' => $this->note,
            'by' => $this->whenLoaded('user', fn () => $this->user?->name),
            'invoice_number' => $this->whenLoaded('invoice', fn () => $this->invoice?->invoice_number),
            'created_at' => $this->created_at,
        ];
    }
}
