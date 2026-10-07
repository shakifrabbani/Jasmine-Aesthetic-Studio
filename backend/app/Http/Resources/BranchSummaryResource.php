<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Branch;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The compact branch shape embedded in other resources (a staff member's,
 * an appointment's, an invoice's branch; the signed-in user's branch) — just
 * enough to label and link it. BranchResource is the full admin view.
 *
 * @mixin Branch
 */
class BranchSummaryResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'name' => $this->name,
            'code' => $this->code,
            'city' => $this->city,
            'phone' => $this->phone,
            'address' => $this->address,
            'receipt_footer' => $this->receipt_footer,
            'status' => $this->status->value,
        ];
    }
}
