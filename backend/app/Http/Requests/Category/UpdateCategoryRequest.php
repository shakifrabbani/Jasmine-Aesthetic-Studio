<?php

declare(strict_types=1);

namespace App\Http\Requests\Category;

use App\Enums\CategoryStatus;
use App\Models\Service;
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
        $this->merge([
            'slug' => $this->slug === '' ? null : $this->slug,
            'display_order' => $this->display_order === '' ? null : $this->display_order,
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            // See StoreCategoryRequest. A rename carries over to every service in it (CategoryService::update()).
            'name' => [
                'required', 'string', 'max:255',
                Rule::unique('categories', 'name')->whereNull('deleted_at')->ignore($this->route('category'), 'uuid'),
                Rule::notIn([Service::DEALS_CATEGORY]),
            ],
            'slug' => [
                'nullable', 'string', 'max:255', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/',
                Rule::unique('categories', 'slug')->ignore($this->route('category'), 'uuid'),
            ],
            'status' => ['required', Rule::in(CategoryStatus::values())],
            // The one category whose prices the till may change (CategoryService keeps it to one).
            'pos_price_editable' => ['sometimes', 'boolean'],
            'description' => ['nullable', 'string', 'max:1000'],
            'display_order' => ['nullable', 'integer', 'min:0', 'max:65535'],
            'image' => ['nullable', 'image', 'max:5120'],
        ];
    }
}
