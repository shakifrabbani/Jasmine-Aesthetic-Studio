<?php

declare(strict_types=1);

namespace App\Http\Requests\Category;

use App\Enums\CategoryStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * A multipart form has no way to send a literal `null` — a blank slug
     * arrives as `""`, which would fail the slug regex outright instead of
     * being treated as "regenerate it" (see CategoryService::update()).
     */
    protected function prepareForValidation(): void
    {
        $this->merge(['slug' => $this->slug === '' ? null : $this->slug]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'slug' => [
                'nullable', 'string', 'max:255', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/',
                Rule::unique('categories', 'slug')->ignore($this->route('category'), 'uuid'),
            ],
            'status' => ['required', Rule::in(CategoryStatus::values())],
            'image' => ['nullable', 'image', 'max:5120'],
        ];
    }
}
