<?php

declare(strict_types=1);

namespace App\Http\Requests\Blog;

use App\Enums\BlogPostStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreBlogPostRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'excerpt' => $this->excerpt === '' ? null : $this->excerpt,
            'featured_image_path' => $this->featured_image_path === '' ? null : $this->featured_image_path,
            'og_image_path' => $this->og_image_path === '' ? null : $this->og_image_path,
            'category_uuid' => $this->category_uuid === '' ? null : $this->category_uuid,
            'author_uuid' => $this->author_uuid === '' ? null : $this->author_uuid,
            'publish_date' => $this->publish_date === '' ? null : $this->publish_date,
            'seo_title' => $this->seo_title === '' ? null : $this->seo_title,
            'seo_description' => $this->seo_description === '' ? null : $this->seo_description,
            'seo_keywords' => $this->seo_keywords === '' ? null : $this->seo_keywords,
            'canonical_url' => $this->canonical_url === '' ? null : $this->canonical_url,
            'og_title' => $this->og_title === '' ? null : $this->og_title,
            'og_description' => $this->og_description === '' ? null : $this->og_description,
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/', Rule::unique('blog_posts', 'slug')],
            'excerpt' => ['nullable', 'string', 'max:500'],
            'content' => ['nullable', 'string'],
            'featured_image' => ['nullable', 'image', 'max:5120'],
            // Alternative to uploading a new file — the path of an
            // already-hosted image picked via MediaPicker. A real upload
            // (above) wins if both are somehow sent; see BlogPostService.
            'featured_image_path' => ['nullable', 'string', 'max:500'],
            'og_image' => ['nullable', 'image', 'max:5120'],
            'og_image_path' => ['nullable', 'string', 'max:500'],
            'author_uuid' => ['nullable', 'uuid', 'exists:users,uuid'],
            'category_uuid' => ['nullable', 'uuid', 'exists:blog_categories,uuid'],
            'tag_names' => ['nullable', 'array'],
            'tag_names.*' => ['string', 'max:100'],
            'status' => ['required', Rule::in(BlogPostStatus::values())],
            'publish_date' => [
                Rule::requiredIf(fn () => $this->input('status') === BlogPostStatus::Scheduled->value),
                'nullable', 'date',
            ],
            'seo_title' => ['nullable', 'string', 'max:255'],
            'seo_description' => ['nullable', 'string', 'max:500'],
            'seo_keywords' => ['nullable', 'string', 'max:500'],
            'canonical_url' => ['nullable', 'string', 'max:255'],
            'og_title' => ['nullable', 'string', 'max:255'],
            'og_description' => ['nullable', 'string', 'max:500'],
            'is_featured' => ['sometimes', 'boolean'],
            'display_order' => ['nullable', 'integer', 'min:0'],
        ];
    }
}
