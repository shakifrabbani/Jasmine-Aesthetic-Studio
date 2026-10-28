<?php

declare(strict_types=1);

namespace App\Http\Requests\Payroll;

use App\Enums\PayrollPaymentMethod;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSalaryAdvanceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        foreach (['installment_amount', 'reason'] as $field) {
            if ($this->input($field) === '') {
                $this->merge([$field => null]);
            }
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'staff_uuid' => ['required', 'uuid', 'exists:staff,uuid'],
            'amount' => ['required', 'numeric', 'min:1', 'max:99999999.99'],
            'installment_amount' => ['nullable', 'numeric', 'min:1', 'max:99999999.99'],
            'issued_on' => ['required', 'date', 'before_or_equal:today'],
            'payment_method' => ['required', Rule::in(PayrollPaymentMethod::values())],
            'reason' => ['nullable', 'string', 'max:255'],
        ];
    }
}
