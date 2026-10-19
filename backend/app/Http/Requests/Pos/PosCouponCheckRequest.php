<?php

declare(strict_types=1);

namespace App\Http\Requests\Pos;

use Illuminate\Foundation\Http\FormRequest;

/**
 * The till asking "what would this coupon take off this bill?" — the bill's
 * lines exactly as the checkout will send them (PosService::checkCoupon()),
 * or an appointment being checked out. Records nothing.
 */
class PosCouponCheckRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'code' => ['required', 'string', 'max:50'],
            'phone' => ['nullable', 'string', 'max:32'],
            'appointment_uuid' => ['nullable', 'uuid', 'prohibits:service_uuids'],
            'price' => ['nullable', 'numeric', 'gt:0', 'max:'.PosCheckoutRequest::MAX_AMOUNT],
            'service_uuids' => ['required_without:appointment_uuid', 'array', 'min:1'],
            'service_uuids.*' => ['uuid', 'exists:services,uuid'],
            'service_prices' => ['nullable', 'array'],
            'service_prices.*' => ['nullable', 'numeric', 'gt:0', 'max:'.PosCheckoutRequest::MAX_AMOUNT],
        ];
    }
}
