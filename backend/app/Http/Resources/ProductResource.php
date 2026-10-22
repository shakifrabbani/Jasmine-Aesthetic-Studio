<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/** @mixin Product */
class ProductResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'name' => $this->name,
            'sku' => $this->sku,
            'description' => $this->description,
            'price' => (float) $this->price,
            'track_stock' => $this->track_stock,
            'stock_quantity' => $this->stock_quantity,
            'low_stock_threshold' => $this->low_stock_threshold,
            'low_stock_at' => $this->lowStockAt(),
            'is_low_stock' => $this->isLowOnStock(),
            'is_out_of_stock' => $this->isOutOfStock(),
            'is_active' => $this->is_active,
            'image_path' => $this->image_path,
            'image_url' => $this->image_path ? Storage::disk('public')->url($this->image_path) : null,
            'created_at' => $this->created_at,
            'branch' => $this->whenLoaded('branch', fn () => $this->branch ? new BranchSummaryResource($this->branch) : null),
        ];
    }
}
