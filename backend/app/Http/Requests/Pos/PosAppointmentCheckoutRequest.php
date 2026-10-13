<?php

declare(strict_types=1);

namespace App\Http\Requests\Pos;

use App\Enums\PaymentMethod;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Checking out an existing appointment at the till (PosService::checkoutAppointment()). */
class PosAppointmentCheckoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $nullIfBlank = fn (string $key) => $this->input($key) === '' ? null : $this->input($key);

        $this->merge([
            'price' => $nullIfBlank('price'),
            'discount_amount' => $nullIfBlank('discount_amount'),
            'discount_percent' => $nullIfBlank('discount_percent'),
            'payment_method' => $nullIfBlank('payment_method'),
            'payment_reference' => $nullIfBlank('payment_reference'),
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            // Override for the appointment's own service line; null = the
            // price snapshotted when it was booked.
            'price' => ['nullable', 'numeric', 'min:0'],
            'custom_items' => ['nullable', 'array'],
            'custom_items.*.description' => ['required', 'string', 'max:255'],
            'custom_items.*.unit_price' => ['required', 'numeric', 'min:0'],
            'discount_amount' => ['nullable', 'numeric', 'min:0', 'prohibits:discount_percent'],
            'discount_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'payment_method' => ['nullable', Rule::in(PaymentMethod::values())],
            'payment_reference' => ['nullable', 'string', 'max:255'],
            // Same as PosCheckoutRequest — a retried checkout returns its bill.
            'idempotency_key' => ['nullable', 'uuid'],
        ];
    }
}
