<?php

declare(strict_types=1);

namespace App\Http\Requests\Offer;

use App\Enums\DiscountType;
use App\Enums\OfferStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateOfferRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'description' => $this->description === '' ? null : $this->description,
            'coupon_code' => $this->coupon_code === '' ? null : $this->coupon_code,
            'min_order_value' => $this->min_order_value === '' ? null : $this->min_order_value,
            'usage_limit' => $this->usage_limit === '' ? null : $this->usage_limit,
            'cta_text' => $this->cta_text === '' ? null : $this->cta_text,
            'cta_url' => $this->cta_url === '' ? null : $this->cta_url,
        ]);

        // See StoreOfferRequest's docblock for why this is needed.
        if ($this->has('service_uuids')) {
            $this->merge([
                'service_uuids' => array_values(array_filter(
                    (array) $this->input('service_uuids'),
                    fn ($uuid) => $uuid !== '' && $uuid !== null,
                )),
            ]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/', Rule::unique('offers', 'slug')->ignore($this->route('offer'), 'uuid')],
            'description' => ['nullable', 'string', 'max:10000'],
            'discount_type' => ['required', Rule::in(DiscountType::values())],
            'discount_value' => array_filter([
                'required', 'numeric', 'min:0',
                $this->input('discount_type') === DiscountType::Percentage->value ? 'max:100' : null,
            ]),
            'starts_at' => ['required', 'date'],
            'ends_at' => ['required', 'date', 'after:starts_at'],
            'banner_image' => ['nullable', 'image', 'max:5120'],
            'thumbnail' => ['nullable', 'image', 'max:5120'],
            'coupon_code' => ['nullable', 'string', 'max:50'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'min_order_value' => ['nullable', 'numeric', 'min:0'],
            'status' => ['required', Rule::in(OfferStatus::values())],
            'is_featured' => ['sometimes', 'boolean'],
            'display_order' => ['nullable', 'integer', 'min:0'],
            'cta_text' => ['nullable', 'string', 'max:50'],
            'cta_url' => ['nullable', 'string', 'max:255'],
            'service_uuids' => ['nullable', 'array'],
            'service_uuids.*' => ['uuid', 'exists:services,uuid'],
        ];
    }
}
