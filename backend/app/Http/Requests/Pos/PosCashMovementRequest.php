<?php

declare(strict_types=1);

namespace App\Http\Requests\Pos;

use App\Enums\CashMovementType;
use App\Enums\ExpenseCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Cash put into or taken out of the drawer (CashRegisterService::recordMovement()). */
class PosCashMovementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'device_id' => ['required', 'string', 'max:64'],
            'client_uuid' => ['nullable', 'uuid'],
            'type' => ['required', Rule::in(CashMovementType::values())],
            'amount' => ['required', 'numeric', 'gt:0', 'max:'.PosCheckoutRequest::MAX_AMOUNT],
            'reason' => ['required', 'string', 'max:255'],
            'expense_category' => ['nullable', Rule::in(ExpenseCategory::values())],
            'occurred_at' => ['nullable', 'date'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return ['reason.required' => 'Say what the cash is for.', 'amount.gt' => 'Enter an amount above zero.'];
    }
}
