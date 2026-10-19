<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\CashMovement;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin CashMovement */
class CashMovementResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'client_uuid' => $this->client_uuid,
            'type' => $this->type->value,
            'type_label' => $this->type->label(),
            'amount' => (float) $this->amount,
            'reason' => $this->reason,
            'occurred_at' => $this->occurred_at,
            'created_by' => $this->whenLoaded('createdBy', fn () => $this->createdBy?->name),
        ];
    }
}
