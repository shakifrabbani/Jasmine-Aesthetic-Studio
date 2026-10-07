<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\BlogPostStatus;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

class BlogPost extends Model
{
    use HasFactory, HasUuid, SoftDeletes;

    protected $fillable = [
        'title', 'slug', 'excerpt', 'content', 'featured_image_path', 'author_id', 'blog_category_id',
        'status', 'publish_date', 'seo_title', 'seo_description', 'seo_keywords', 'canonical_url',
        'og_title', 'og_description', 'og_image_path', 'is_featured', 'display_order',
    ];

    protected $hidden = ['id', 'author_id', 'blog_category_id'];

    protected function casts(): array
    {
        return [
            'status' => BlogPostStatus::class,
            'publish_date' => 'datetime',
            'is_featured' => 'boolean',
            'display_order' => 'integer',
        ];
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(BlogCategory::class, 'blog_category_id');
    }

    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(BlogTag::class, 'blog_post_tag');
    }

    /** A scheduled post whose publish_date has already arrived — worth flagging in the admin UI, but never auto-flipped (no scheduler infrastructure exists yet). */
    public function isDue(): bool
    {
        return $this->status === BlogPostStatus::Scheduled
            && $this->publish_date !== null
            && $this->publish_date->lte(Carbon::now());
    }
}
