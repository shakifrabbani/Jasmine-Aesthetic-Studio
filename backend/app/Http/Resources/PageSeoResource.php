<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\PageSeo */
class PageSeoResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'page_key' => $this->page_key,
            'title' => $this->title,
            'description' => $this->description,
            'canonical_url' => $this->canonical_url,
            'og_title' => $this->og_title,
            'og_description' => $this->og_description,
            'og_image_path' => $this->og_image_path,
            'og_image_url' => $this->ogImageUrl(),
            'updated_at' => $this->updated_at,
        ];
    }
}
