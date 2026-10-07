<?php

declare(strict_types=1);

namespace App\Http\Requests\PricingPlan;

use App\Enums\PricingPlanStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class BulkUpdateStatusPricingPlanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'uuids' => ['required', 'array', 'min:1'],
            'uuids.*' => ['required', 'uuid', 'exists:pricing_plans,uuid'],
            'status' => ['required', Rule::in(PricingPlanStatus::values())],
        ];
    }
}
