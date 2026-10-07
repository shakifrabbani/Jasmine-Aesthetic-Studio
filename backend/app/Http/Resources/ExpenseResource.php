<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Expense;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/** @mixin Expense */
class ExpenseResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'title' => $this->title,
            'category' => $this->category->value,
            'category_label' => $this->category->label(),
            'amount' => (float) $this->amount,
            'date' => $this->date,
            'payment_method' => $this->payment_method?->value,
            'description' => $this->description,
            'receipt_path' => $this->receipt_path,
            'receipt_url' => $this->receipt_path ? Storage::disk('public')->url($this->receipt_path) : null,
            'branch' => $this->whenLoaded('branch', fn () => $this->branch ? new BranchSummaryResource($this->branch) : null),
            'created_by' => $this->whenLoaded('createdBy', fn () => $this->createdBy?->name),
            'created_at' => $this->created_at,
            'deleted_at' => $this->deleted_at,
        ];
    }
}
