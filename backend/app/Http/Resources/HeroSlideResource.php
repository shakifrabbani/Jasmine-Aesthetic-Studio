<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/** @mixin \App\Models\HeroSlide */
class HeroSlideResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'badge_text' => $this->badge_text,
            'heading' => $this->heading,
            'highlighted_heading' => $this->highlighted_heading,
            'description' => $this->description,
            'primary_button_text' => $this->primary_button_text,
            'primary_button_link' => $this->primary_button_link,
            'secondary_button_text' => $this->secondary_button_text,
            'secondary_button_link' => $this->secondary_button_link,
            'hero_image_path' => $this->hero_image_path,
            'hero_image_url' => $this->hero_image_path ? Storage::disk('public')->url($this->hero_image_path) : null,
            'background_image_path' => $this->background_image_path,
            'background_image_url' => $this->background_image_path ? Storage::disk('public')->url($this->background_image_path) : null,
            'display_order' => $this->display_order,
            'status' => $this->status->value,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
            'deleted_at' => $this->deleted_at,
        ];
    }
}
