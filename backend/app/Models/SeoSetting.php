<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

/** Singleton — always exactly one row (id=1). Global SEO defaults. */
class SeoSetting extends Model
{
    protected $fillable = [
        'site_title', 'meta_description', 'keywords', 'og_image_path', 'favicon_path',
        'robots_txt', 'google_analytics_id', 'google_search_console_code',
    ];

    public function ogImageUrl(): ?string
    {
        return $this->og_image_path ? Storage::disk('public')->url($this->og_image_path) : null;
    }
}
