<?php

declare(strict_types=1);

namespace App\Http\Requests\Service;

use Illuminate\Foundation\Http\FormRequest;

/**
 * A branch's own take on a salon-menu item: its own price (blank = the salon
 * price), an optional sale price, and/or hidden at the branch.
 */
class UpdateBranchServiceSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        foreach (['price', 'discount_price'] as $field) {
            if ($this->input($field) === '') {
                $this->merge([$field => null]);
            }
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'is_hidden' => ['sometimes', 'boolean'],
            'price' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:99999.99'],
            'discount_price' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:99999.99'],
        ];
    }
}
