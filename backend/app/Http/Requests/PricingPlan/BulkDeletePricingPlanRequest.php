<?php

declare(strict_types=1);

namespace App\Http\Requests\PricingPlan;

use Illuminate\Foundation\Http\FormRequest;

class BulkDeletePricingPlanRequest extends FormRequest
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
        ];
    }
}
