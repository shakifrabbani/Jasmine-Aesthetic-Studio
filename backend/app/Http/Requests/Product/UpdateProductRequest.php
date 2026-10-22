<?php

declare(strict_types=1);

namespace App\Http\Requests\Product;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Same fields as adding a product, except the branch and the stock level:
 * a product stays at the branch it was added to, and its stock changes only
 * through a recorded adjustment (POST /products/{product}/stock).
 */
class UpdateProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $nullIfBlank = fn (string $key) => $this->input($key) === '' ? null : $this->input($key);
        $sku = $nullIfBlank('sku');

        $this->merge([
            'sku' => $sku === null ? null : trim((string) $sku),
            'description' => $nullIfBlank('description'),
            'low_stock_threshold' => $nullIfBlank('low_stock_threshold'),
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'sku' => ['nullable', 'string', 'max:64'],
            'description' => ['nullable', 'string', 'max:2000'],
            'price' => ['required', 'numeric', 'min:0.01', 'max:9999999.99'],
            'track_stock' => ['sometimes', 'boolean'],
            'low_stock_threshold' => ['nullable', 'integer', 'min:0', 'max:100000'],
            'is_active' => ['sometimes', 'boolean'],
            'image' => ['nullable', 'image', 'max:5120'],
            'branch_uuid' => ['prohibited'],
            'stock_quantity' => ['prohibited'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'price.min' => "A product's price must be more than zero.",
            'stock_quantity.prohibited' => 'Change the stock with Restock / Adjust stock, so the change is recorded.',
            'branch_uuid.prohibited' => 'A product stays at the branch it was added to.',
        ];
    }
}
