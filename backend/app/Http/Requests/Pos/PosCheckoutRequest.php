<?php

declare(strict_types=1);

namespace App\Http\Requests\Pos;

use App\Enums\PaymentMethod;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PosCheckoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $nullIfBlank = fn (string $key) => $this->input($key) === '' ? null : $this->input($key);

        $this->merge([
            'name' => $nullIfBlank('name'),
            'phone' => $nullIfBlank('phone'),
            'email' => $nullIfBlank('email'),
            'notes' => $nullIfBlank('notes'),
            'staff_uuid' => $nullIfBlank('staff_uuid'),
            'payment_method' => $nullIfBlank('payment_method'),
            'payment_reference' => $nullIfBlank('payment_reference'),
            'discount_amount' => $nullIfBlank('discount_amount'),
            'discount_percent' => $nullIfBlank('discount_percent'),
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            // Customer is optional at the till: no phone = anonymous walk-in.
            'name' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
            'email' => ['nullable', 'email', 'max:255'],
            'notes' => ['nullable', 'string', 'max:1000'],
            // Who did the work — for staff-performance reporting. Must be on
            // this branch's team (checked by the scoped lookup in the service).
            'staff_uuid' => ['nullable', 'uuid', 'exists:staff,uuid'],
            // When the service happened; defaults to "now". No after:now —
            // a sale can be entered right after the service finishes.
            'scheduled_at' => ['nullable', 'date'],
            'service_uuids' => ['array', 'required_without:custom_items'],
            'service_uuids.*' => ['uuid', 'exists:services,uuid'],
            // Optional per-line price override, positionally aligned with
            // service_uuids; null = catalogue price.
            'service_prices' => ['nullable', 'array'],
            'service_prices.*' => ['nullable', 'numeric', 'min:0'],
            // Free-text bill lines not tied to a catalogue service.
            'custom_items' => ['nullable', 'array', 'required_without:service_uuids'],
            'custom_items.*.description' => ['required', 'string', 'max:255'],
            'custom_items.*.unit_price' => ['required', 'numeric', 'min:0'],
            // Bill-level discount: a flat amount OR a percentage, not both.
            'discount_amount' => ['nullable', 'numeric', 'min:0', 'prohibits:discount_percent'],
            'discount_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'payment_method' => ['nullable', Rule::in(PaymentMethod::values())],
            'payment_reference' => ['nullable', 'string', 'max:255'],
            // One key per sale from the till: repeating it (a retry after a
            // lost reply) returns the bill already issued, not a second one.
            'idempotency_key' => ['nullable', 'uuid'],
        ];
    }
}
