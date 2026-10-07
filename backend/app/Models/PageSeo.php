<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

/** A fixed, seeded set of rows keyed by page_key — config, not open-ended content. */
class PageSeo extends Model
{
    protected $table = 'page_seo';

    protected $fillable = ['page_key', 'title', 'description', 'canonical_url', 'og_title', 'og_description', 'og_image_path'];

    public function ogImageUrl(): ?string
    {
        return $this->og_image_path ? Storage::disk('public')->url($this->og_image_path) : null;
    }
}
