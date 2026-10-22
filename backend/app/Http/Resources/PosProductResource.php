<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/**
 * What the till needs to sell a product: its price, and how many are left
 * when they are counted.
 *
 * @mixin Product
 */
class PosProductResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'name' => $this->name,
            'sku' => $this->sku,
            'price' => (float) $this->price,
            'track_stock' => $this->track_stock,
            'stock_quantity' => $this->track_stock ? $this->stock_quantity : null,
            'is_low_stock' => $this->isLowOnStock(),
            'is_out_of_stock' => $this->isOutOfStock(),
            'image_url' => $this->image_path ? Storage::disk('public')->url($this->image_path) : null,
        ];
    }
}
