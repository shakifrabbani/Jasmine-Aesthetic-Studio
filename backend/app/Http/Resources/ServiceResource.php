<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Service;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/** @mixin Service */
class ServiceResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        // Set when this item is listed for a branch (its menu): the branch's
        // own price / visibility for a salon-menu item.
        $setting = $this->isBranchOnly() ? null : $this->loadedBranchSetting();

        return [
            'uuid' => $this->uuid,
            'name' => $this->name,
            'slug' => $this->slug,
            'category' => $this->category,
            'gender' => $this->gender?->value,
            'description' => $this->description,
            // What applies at the branch in context (salon prices otherwise).
            'price' => $this->listPrice($setting),
            'discount_price' => $this->salePrice($setting),
            'effective_price' => $this->effectivePrice($setting),
            'price_type' => $this->price_type ?? 'fixed',
            'max_price' => $this->max_price !== null ? (float) $this->max_price : null,
            'price_options' => $this->price_options ?? [],
            'price_note' => $this->price_note,
            'price_to_confirm' => (bool) $this->price_to_confirm,
            // The salon menu's own prices, for comparison.
            'base_price' => (float) $this->price,
            'base_discount_price' => $this->discount_price !== null ? (float) $this->discount_price : null,
            // 'salon' = the salon menu (website default, every branch);
            // 'branch' = only the owning branch offers it.
            'scope' => $this->isBranchOnly() ? 'branch' : 'salon',
            'branch' => $this->whenLoaded('branch', fn () => $this->branch ? new BranchSummaryResource($this->branch) : null),
            'at_branch' => $this->relationLoaded('branchSetting') && ! $this->isBranchOnly() ? [
                'is_hidden' => (bool) $setting?->is_hidden,
                'has_price_override' => (bool) $setting?->overridesPrice(),
            ] : null,
            'duration_minutes' => $this->duration_minutes,
            'image_path' => $this->image_path,
            'image_url' => $this->image_path ? Storage::disk('public')->url($this->image_path) : null,
            'is_featured' => $this->is_featured,
            'display_order' => $this->display_order,
            'status' => $this->status->value,
            'meta_title' => $this->meta_title,
            'meta_description' => $this->meta_description,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
            'deleted_at' => $this->deleted_at,
        ];
    }
}
