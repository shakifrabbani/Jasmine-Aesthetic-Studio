<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/** @mixin \App\Models\BlogPost */
class BlogPostResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $ogImagePath = $this->og_image_path ?? $this->featured_image_path;

        return [
            'uuid' => $this->uuid,
            'title' => $this->title,
            'slug' => $this->slug,
            'excerpt' => $this->excerpt,
            'content' => $this->content,
            'featured_image_path' => $this->featured_image_path,
            'featured_image_url' => $this->featured_image_path ? Storage::disk('public')->url($this->featured_image_path) : null,
            'author' => $this->whenLoaded('author', fn () => $this->author ? [
                'uuid' => $this->author->uuid,
                'name' => $this->author->name,
            ] : null),
            'category' => $this->whenLoaded('category', fn () => $this->category ? [
                'uuid' => $this->category->uuid,
                'name' => $this->category->name,
                'slug' => $this->category->slug,
            ] : null),
            'tags' => $this->whenLoaded('tags', fn () => $this->tags->map(fn ($tag) => [
                'uuid' => $tag->uuid,
                'name' => $tag->name,
                'slug' => $tag->slug,
            ])),
            'status' => $this->status->value,
            'publish_date' => $this->publish_date,
            // A scheduled post whose date has already passed — the admin UI
            // can flag this, but it's never auto-flipped (see BlogPost::isDue()).
            'is_due' => $this->isDue(),
            'seo_title' => $this->seo_title,
            'seo_description' => $this->seo_description,
            'seo_keywords' => $this->seo_keywords,
            'canonical_url' => $this->canonical_url,
            'og_title' => $this->og_title,
            'og_description' => $this->og_description,
            'og_image_path' => $this->og_image_path,
            'og_image_url' => $ogImagePath ? Storage::disk('public')->url($ogImagePath) : null,
            'is_featured' => $this->is_featured,
            'display_order' => $this->display_order,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
            'deleted_at' => $this->deleted_at,
        ];
    }
}
