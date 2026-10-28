<?php

declare(strict_types=1);

namespace App\Http\Requests\Payroll;

use App\Enums\CommissionBasis;
use App\Enums\SalaryType;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSalaryProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        foreach (['commission_basis', 'incentive_type', 'notes', 'base_salary', 'commission_rate', 'incentive_value', 'incentive_target'] as $field) {
            if ($this->input($field) === '') {
                $this->merge([$field => null]);
            }
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $type = SalaryType::tryFrom((string) $this->input('salary_type'));

        return [
            'effective_from' => ['required', 'date'],
            'salary_type' => ['required', Rule::in(SalaryType::values())],
            'base_salary' => [$type?->paysBase() ? 'required' : 'nullable', 'numeric', $type?->paysBase() ? 'min:0.01' : 'min:0', 'max:99999999.99'],
            'commission_basis' => [$type?->paysCommission() ? 'required' : 'nullable', Rule::in(CommissionBasis::values())],
            'commission_rate' => [$type?->paysCommission() ? 'required' : 'nullable', 'numeric', $type?->paysCommission() ? 'min:0.01' : 'min:0', 'max:100'],
            'service_uuids' => [$type?->paysCommission() && $this->input('commission_basis') === CommissionBasis::SelectedServices->value ? 'required' : 'nullable', 'array'],
            'service_uuids.*' => ['uuid', 'exists:services,uuid'],
            'incentive_type' => [$type?->paysIncentive() ? 'required' : 'nullable', Rule::in(['fixed', 'percentage'])],
            'incentive_value' => [$type?->paysIncentive() ? 'required' : 'nullable', 'numeric', $type?->paysIncentive() ? 'min:0.01' : 'min:0', 'max:99999999.99'],
            'incentive_target' => ['nullable', 'numeric', 'min:0', 'max:99999999.99'],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($this->input('incentive_type') === 'percentage' && (float) $this->input('incentive_value') > 100) {
                $validator->errors()->add('incentive_value', 'A percentage incentive cannot be more than 100.');
            }
        }];
    }
}
