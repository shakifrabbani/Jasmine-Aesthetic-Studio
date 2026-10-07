<?php

declare(strict_types=1);

namespace App\Http\Requests\Coupon;

use Illuminate\Foundation\Http\FormRequest;

class ValidateCouponRequest extends FormRequest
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
            'customer_uuid' => ['nullable', 'uuid', 'exists:customers,uuid'],
            'order_amount' => ['nullable', 'numeric', 'min:0'],
        ];
    }
}
