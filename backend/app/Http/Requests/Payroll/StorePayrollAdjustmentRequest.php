<?php

declare(strict_types=1);

namespace App\Http\Requests\Payroll;

use App\Enums\AdjustmentKind;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StorePayrollAdjustmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->input('reason') === '') {
            $this->merge(['reason' => null]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'staff_uuid' => ['required', 'uuid', 'exists:staff,uuid'],
            'period' => ['required', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'kind' => ['required', Rule::enum(AdjustmentKind::class)],
            'category' => ['required', 'string', 'max:24'],
            'amount' => ['required', 'numeric', 'min:0.01', 'max:99999999.99'],
            'reason' => ['nullable', 'string', 'max:255'],
        ];
    }
}
