<?php

declare(strict_types=1);

namespace App\Http\Requests\Finance;

use App\Enums\PaymentMethod;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StorePaymentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'reference' => $this->reference === '' ? null : $this->reference,
            'notes' => $this->notes === '' ? null : $this->notes,
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'invoice_uuid' => ['required', 'uuid', 'exists:invoices,uuid'],
            // Upper bound is enforced against the invoice's actual remaining
            // balance server-side in PaymentService::record() — a static max
            // here can't know that number.
            'amount' => ['required', 'numeric', 'min:0.01'],
            'method' => ['required', Rule::in(PaymentMethod::values())],
            'reference' => ['nullable', 'string', 'max:255'],
            'paid_at' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
