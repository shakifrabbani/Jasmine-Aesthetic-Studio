<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\HomepageSection */
class HomepageSectionResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'section_key' => $this->section_key,
            'title' => $this->title,
            'description' => $this->description,
            'button_text' => $this->button_text,
            'item_count' => $this->item_count,
            'display_order' => $this->display_order,
            'is_active' => $this->is_active,
            'updated_at' => $this->updated_at,
        ];
    }
}
