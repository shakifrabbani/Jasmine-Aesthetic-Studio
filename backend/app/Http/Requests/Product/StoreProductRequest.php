<?php

declare(strict_types=1);

namespace App\Http\Requests\Product;

use Illuminate\Foundation\Http\FormRequest;

class StoreProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** A multipart form can't send a literal null: a blank field arrives as "". */
    protected function prepareForValidation(): void
    {
        $nullIfBlank = fn (string $key) => $this->input($key) === '' ? null : $this->input($key);
        $sku = $nullIfBlank('sku');

        $this->merge([
            'branch_uuid' => $nullIfBlank('branch_uuid'),
            'sku' => $sku === null ? null : trim((string) $sku),
            'description' => $nullIfBlank('description'),
            'stock_quantity' => $nullIfBlank('stock_quantity'),
            'low_stock_threshold' => $nullIfBlank('low_stock_threshold'),
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            // The Super Admin names the branch the product is sold at; a Branch Admin's is always their own.
            'branch_uuid' => ['nullable', 'uuid', 'exists:branches,uuid'],
            'name' => ['required', 'string', 'max:255'],
            'sku' => ['nullable', 'string', 'max:64'],
            'description' => ['nullable', 'string', 'max:2000'],
            'price' => ['required', 'numeric', 'min:0.01', 'max:9999999.99'],
            'track_stock' => ['sometimes', 'boolean'],
            // What is on the shelf now — the product's opening stock.
            'stock_quantity' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'low_stock_threshold' => ['nullable', 'integer', 'min:0', 'max:100000'],
            'is_active' => ['sometimes', 'boolean'],
            'image' => ['nullable', 'image', 'max:5120'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'price.min' => "A product's price must be more than zero.",
        ];
    }
}
