<?php

declare(strict_types=1);

namespace App\Http\Requests\Category;

use App\Enums\CategoryStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** See UpdateCategoryRequest's docblock — same empty-string-on-multipart reasoning. */
    protected function prepareForValidation(): void
    {
        $this->merge(['slug' => $this->slug === '' ? null : $this->slug]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/', Rule::unique('categories', 'slug')],
            'status' => ['required', Rule::in(CategoryStatus::values())],
            'image' => ['nullable', 'image', 'max:5120'],
        ];
    }
}
