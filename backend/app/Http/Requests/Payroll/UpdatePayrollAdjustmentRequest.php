<?php

declare(strict_types=1);

namespace App\Http\Requests\Payroll;

use App\Enums\AdjustmentKind;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePayrollAdjustmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'kind' => ['sometimes', Rule::enum(AdjustmentKind::class)],
            'category' => ['sometimes', 'string', 'max:24'],
            'amount' => ['sometimes', 'numeric', 'min:0.01', 'max:99999999.99'],
            'reason' => ['sometimes', 'nullable', 'string', 'max:255'],
        ];
    }
}
