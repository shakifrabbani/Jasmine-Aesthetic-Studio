<?php

declare(strict_types=1);

namespace App\Http\Requests\Gallery;

use App\Enums\GalleryCategory;
use App\Enums\GalleryStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreGalleryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'alt_text' => $this->alt_text === '' ? null : $this->alt_text,
            'description' => $this->description === '' ? null : $this->description,
            'caption' => $this->caption === '' ? null : $this->caption,
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'alt_text' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
            'caption' => ['nullable', 'string', 'max:500'],
            'category' => ['required', Rule::in(GalleryCategory::values())],
            'is_featured' => ['sometimes', 'boolean'],
            'display_order' => ['nullable', 'integer', 'min:0'],
            'status' => ['required', Rule::in(GalleryStatus::values())],
            'image' => ['required', 'image', 'max:5120'],
        ];
    }
}
