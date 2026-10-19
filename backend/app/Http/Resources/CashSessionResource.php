<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\CashSession;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin CashSession */
class CashSessionResource extends JsonResource
{
    /** @var array<string, mixed>|null live figures, when the caller worked them out */
    private ?array $figures = null;

    public function withFigures(array $figures): static
    {
        $this->figures = $figures;

        return $this;
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'business_date' => $this->business_date?->toDateString(),
            'counter' => $this->whenLoaded('counter', fn () => $this->counter ? ['uuid' => $this->counter->uuid, 'name' => $this->counter->name] : null),
            'branch' => $this->whenLoaded('branch', fn () => $this->branch ? new BranchSummaryResource($this->branch) : null),
            'opened_by' => $this->whenLoaded('openedBy', fn () => $this->openedBy?->name),
            'opened_at' => $this->opened_at,
            'opening_cash' => (float) $this->opening_cash,
            'opening_note' => $this->opening_note,
            'closed_by' => $this->whenLoaded('closedBy', fn () => $this->closedBy?->name),
            'closed_at' => $this->closed_at,
            'counted_cash' => $this->counted_cash !== null ? (float) $this->counted_cash : null,
            'expected_cash' => $this->expected_cash !== null ? (float) $this->expected_cash : null,
            'difference' => $this->difference !== null ? (float) $this->difference : null,
            'closing_note' => $this->closing_note,
            'awaiting_transactions' => count($this->awaited_transactions ?? []),
            'finalized_at' => $this->finalized_at,
            'reopen_count' => $this->reopen_count,
            'figures' => $this->figures ?? $this->closing_snapshot,
        ];
    }
}
