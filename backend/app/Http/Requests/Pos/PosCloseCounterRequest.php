<?php

declare(strict_types=1);

namespace App\Http\Requests\Pos;

use Illuminate\Foundation\Http\FormRequest;

/** Counter Close (CashRegisterService::close()). */
class PosCloseCounterRequest extends FormRequest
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
            'counted_cash' => ['required', 'numeric', 'min:0', 'max:'.PosCheckoutRequest::MAX_AMOUNT],
            'note' => ['nullable', 'string', 'max:1000'],
            // Every sale, collection and movement the till recorded in this
            // session (its client ids): any the server hasn't got yet keep the
            // session "closing" until they arrive.
            'transactions' => ['nullable', 'array', 'max:5000'],
            'transactions.*' => ['string', 'max:64'],
            'till_expected_cash' => ['nullable', 'numeric'],
            'closed_at' => ['nullable', 'date'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return ['counted_cash.required' => 'Count the cash in the drawer and enter it.'];
    }
}
