<?php

declare(strict_types=1);

namespace App\Http\Requests\FeatureItem;

use App\Enums\CmsStatus;
use App\Enums\FeatureGroup;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateFeatureItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'group' => ['required', Rule::in(FeatureGroup::values())],
            'icon' => ['nullable', 'string', 'max:100'],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:1000'],
            'display_order' => ['nullable', 'integer', 'min:0'],
            'status' => ['required', Rule::in(CmsStatus::values())],
        ];
    }
}
