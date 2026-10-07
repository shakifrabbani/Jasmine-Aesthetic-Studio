<?php

declare(strict_types=1);

namespace App\Http\Requests\PricingPlan;

use App\Enums\BillingPeriod;
use App\Enums\PricingPlanStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePricingPlanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/', Rule::unique('pricing_plans', 'slug')->ignore($this->route('plan'), 'uuid')],
            'short_description' => ['nullable', 'string', 'max:500'],
            'description' => ['nullable', 'string', 'max:10000'],
            'price' => ['required', 'numeric', 'min:0', 'max:999999.99'],
            'billing_period' => ['required', Rule::in(BillingPeriod::values())],
            'currency' => ['nullable', 'string', 'max:10'],
            'features' => ['nullable', 'array'],
            'features.*' => ['string', 'max:255'],
            'is_popular' => ['sometimes', 'boolean'],
            'badge_text' => ['nullable', 'string', 'max:50'],
            'cta_text' => ['nullable', 'string', 'max:50'],
            'cta_url' => ['nullable', 'string', 'max:255'],
            'display_order' => ['nullable', 'integer', 'min:0'],
            'status' => ['required', Rule::in(PricingPlanStatus::values())],
            'is_featured' => ['sometimes', 'boolean'],
            'seo_title' => ['nullable', 'string', 'max:255'],
            'seo_description' => ['nullable', 'string', 'max:500'],
        ];
    }
}
