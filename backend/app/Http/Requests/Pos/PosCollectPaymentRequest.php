<?php

declare(strict_types=1);

namespace App\Http\Requests\Pos;

use App\Enums\PaymentMethod;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Money collected at the till against an earlier, unpaid bill (PosService::collect()). */
class PosCollectPaymentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['payment_method' => $this->input('payment_method') ?: PaymentMethod::Cash->value]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $offline = $this->filled('offline_recorded_at');

        return [
            // The till's id for this collection: it is recorded exactly once.
            'client_uuid' => ['required', 'uuid'],
            'cash_session_uuid' => ['nullable', 'uuid'],
            'amount' => ['required', 'numeric', 'gt:0', 'max:'.PosCheckoutRequest::MAX_AMOUNT],
            // Offline, only cash: a card or transfer can't be confirmed without a connection.
            'payment_method' => ['required', Rule::in($offline ? [PaymentMethod::Cash->value] : PaymentMethod::values())],
            'payment_reference' => ['nullable', 'string', 'max:255'],
            'offline_recorded_at' => ['nullable', 'date'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return ['payment_method.in' => 'Only cash can be taken while the till is offline.'];
    }
}
