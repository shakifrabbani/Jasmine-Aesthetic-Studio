<?php

declare(strict_types=1);

namespace App\Http\Requests\Branch;

use Illuminate\Foundation\Http\FormRequest;

/**
 * What a Branch Admin may change about their own branch: how clients reach
 * it, when it's open and what its receipts say. Its name, code, status and
 * order on the website stay with the Super Admin.
 */
class UpdateOwnBranchRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        foreach (['phone', 'email', 'address', 'city', 'map_url', 'receipt_footer'] as $field) {
            if ($this->input($field) === '') {
                $this->merge([$field => null]);
            }
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'phone' => ['nullable', 'string', 'max:32'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:100'],
            'map_url' => ['nullable', 'url', 'max:1000'],
            'receipt_footer' => ['nullable', 'string', 'max:500'],
            'business_hours' => ['nullable', 'array'],
            'business_hours.*' => ['array'],
            'business_hours.*.closed' => ['sometimes', 'boolean'],
            'business_hours.*.open' => ['nullable', 'date_format:H:i'],
            'business_hours.*.close' => ['nullable', 'date_format:H:i'],
        ];
    }
}
