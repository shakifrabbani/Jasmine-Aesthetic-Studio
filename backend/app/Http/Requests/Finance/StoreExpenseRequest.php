<?php

declare(strict_types=1);

namespace App\Http\Requests\Finance;

use App\Enums\ExpenseCategory;
use App\Enums\PaymentMethod;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreExpenseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'branch_uuid' => $this->branch_uuid === '' ? null : $this->branch_uuid,
            'payment_method' => $this->payment_method === '' ? null : $this->payment_method,
            'description' => $this->description === '' ? null : $this->description,
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'branch_uuid' => ['nullable', 'uuid', 'exists:branches,uuid'],
            'title' => ['required', 'string', 'max:255'],
            'category' => ['required', Rule::in(ExpenseCategory::values())],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'date' => ['required', 'date'],
            'payment_method' => ['nullable', Rule::in(PaymentMethod::values())],
            'description' => ['nullable', 'string', 'max:2000'],
            'receipt' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ];
    }
}
