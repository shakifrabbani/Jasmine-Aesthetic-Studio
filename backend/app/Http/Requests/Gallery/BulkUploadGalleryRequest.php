<?php

declare(strict_types=1);

namespace App\Http\Requests\Gallery;

use App\Enums\GalleryCategory;
use App\Enums\GalleryStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class BulkUploadGalleryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'category' => ['required', Rule::in(GalleryCategory::values())],
            'is_featured' => ['sometimes', 'boolean'],
            'status' => ['required', Rule::in(GalleryStatus::values())],
            'images' => ['required', 'array', 'min:1', 'max:20'],
            'images.*' => ['image', 'max:5120'],
        ];
    }
}
