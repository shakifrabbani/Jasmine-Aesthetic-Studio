<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/** @mixin \App\Models\SeoSetting */
class SeoSettingResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'site_title' => $this->site_title,
            'meta_description' => $this->meta_description,
            'keywords' => $this->keywords,
            'og_image_path' => $this->og_image_path,
            'og_image_url' => $this->ogImageUrl(),
            'favicon_path' => $this->favicon_path,
            'favicon_url' => $this->favicon_path ? Storage::disk('public')->url($this->favicon_path) : null,
            'robots_txt' => $this->robots_txt,
            'google_analytics_id' => $this->google_analytics_id,
            'google_search_console_code' => $this->google_search_console_code,
            'updated_at' => $this->updated_at,
        ];
    }
}
