<?php

declare(strict_types=1);

namespace App\Http\Requests\Coupon;

use App\Enums\CouponStatus;
use App\Enums\DiscountType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateCouponRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'min_amount' => $this->min_amount === '' ? null : $this->min_amount,
            'max_discount' => $this->max_discount === '' ? null : $this->max_discount,
            'starts_at' => $this->starts_at === '' ? null : $this->starts_at,
            'expires_at' => $this->expires_at === '' ? null : $this->expires_at,
            'usage_limit' => $this->usage_limit === '' ? null : $this->usage_limit,
            'per_customer_limit' => $this->per_customer_limit === '' ? null : $this->per_customer_limit,
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'code' => ['required', 'string', 'max:50', 'alpha_dash', Rule::unique('coupons', 'code')->ignore($this->route('coupon'), 'uuid')],
            'name' => ['nullable', 'string', 'max:120'],
            'discount_type' => ['required', Rule::in(DiscountType::values())],
            'discount_value' => array_filter([
                'required', 'numeric', 'gt:0',
                $this->input('discount_type') === DiscountType::Percentage->value ? 'max:100' : null,
            ]),
            'min_amount' => ['nullable', 'numeric', 'min:0'],
            'max_discount' => ['nullable', 'numeric', 'min:0'],
            'starts_at' => ['nullable', 'date'],
            'expires_at' => array_filter([
                'nullable', 'date',
                $this->filled('starts_at') ? 'after:starts_at' : null,
            ]),
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'per_customer_limit' => ['nullable', 'integer', 'min:1'],
            'status' => ['required', Rule::in(CouponStatus::values())],
            'service_uuids' => ['nullable', 'array'],
            'service_uuids.*' => ['uuid', 'exists:services,uuid'],
            // Empty = usable at every branch.
            'branch_uuids' => ['nullable', 'array'],
            'branch_uuids.*' => ['uuid', 'exists:branches,uuid'],
        ];
    }
}
