<?php

declare(strict_types=1);

namespace App\Http\Requests\Product;

use App\Enums\StockMovementType;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** A recorded change to a product's stock: units in (restock) or a correction either way. */
class AdjustStockRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['note' => $this->input('note') === '' ? null : $this->input('note')]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'type' => ['required', Rule::in(StockMovementType::manual())],
            // Signed: + adds units, - removes them.
            'change' => ['required', 'integer', 'not_in:0', 'between:-1000000,1000000'],
            'note' => ['nullable', 'string', 'max:255'],
        ];
    }

    /** A restock can only add units. */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if ($this->input('type') === StockMovementType::Restock->value && (int) $this->input('change') < 0) {
                $validator->errors()->add('change', 'A restock adds units — to take units off, record an adjustment.');
            }
        });
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'change.not_in' => 'Enter how many units to add or remove.',
        ];
    }
}
