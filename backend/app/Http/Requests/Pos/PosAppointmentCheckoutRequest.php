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
            'staff_uuid' => $nullIfBlank('staff_uuid'),
            'coupon_code' => $nullIfBlank('coupon_code'),
            'amount_paid' => $nullIfBlank('amount_paid'),
            'payment_method' => $nullIfBlank('payment_method'),
            'payment_reference' => $nullIfBlank('payment_reference'),
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            // A price of its own for the appointment's service — only for an
            // open-price item; null = the price snapshotted when it was booked.
            'price' => ['nullable', 'numeric', 'gt:0', 'max:'.PosCheckoutRequest::MAX_AMOUNT],
            // Who served the client; required (by the service) when the
            // appointment has nobody assigned.
            'staff_uuid' => ['nullable', 'uuid'],
            'custom_items' => ['prohibited'],
            // Only a coupon an admin created discounts a bill.
            'discount_amount' => ['prohibited'],
            'discount_percent' => ['prohibited'],
            'coupon_code' => ['nullable', 'string', 'max:50'],
            'cash_session_uuid' => ['nullable', 'uuid'],
            'amount_paid' => ['nullable', 'numeric', 'min:0', 'max:'.PosCheckoutRequest::MAX_AMOUNT],
            'payment_method' => ['nullable', Rule::in(PaymentMethod::values())],
            'payment_reference' => ['nullable', 'string', 'max:255'],
            // Same as PosCheckoutRequest — a retried checkout returns its bill.
            'idempotency_key' => ['nullable', 'uuid'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'price.gt' => 'A price must be more than zero.',
            'custom_items.prohibited' => 'Items can\'t be added by hand at the till — add them to the menu in the admin panel.',
            'discount_amount.prohibited' => 'Discounts are given only with a coupon — ask your admin to create one.',
            'discount_percent.prohibited' => 'Discounts are given only with a coupon — ask your admin to create one.',
        ];
    }
}
