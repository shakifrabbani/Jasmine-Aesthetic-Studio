<?php

declare(strict_types=1);

namespace App\Http\Resources\Public;

use App\Models\Service;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/** @mixin Service */
class PublicServiceResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        // Listed for a branch (?branch=): that branch's prices.
        $setting = $this->isBranchOnly() ? null : $this->loadedBranchSetting();

        return [
            'uuid' => $this->uuid,
            'name' => $this->name,
            'slug' => $this->slug,
            'category' => $this->category,
            'gender' => $this->gender?->value,
            'description' => $this->description,
            'price' => $this->listPrice($setting),
            'discount_price' => $this->salePrice($setting),
            'effective_price' => $this->effectivePrice($setting),
            'is_branch_only' => $this->isBranchOnly(),
            // Whether the till may price this item itself (its category is the open-price one). Never a deal.
            'pos_price_editable' => $this->isPosPriceEditable(),
            'duration_minutes' => $this->duration_minutes,
            'image_path' => $this->image_path,
            'image_url' => $this->image_path ? Storage::disk('public')->url($this->image_path) : null,
            'is_featured' => $this->is_featured,
        ];
    }
}
