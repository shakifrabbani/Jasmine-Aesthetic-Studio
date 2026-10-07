<?php

declare(strict_types=1);

namespace App\Http\Requests\Public;

use Illuminate\Foundation\Http\FormRequest;

class CheckAvailabilityRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'staff_uuid' => $this->staff_uuid === '' ? null : $this->staff_uuid,
            'branch_uuid' => $this->branch_uuid === '' ? null : $this->branch_uuid,
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'branch_uuid' => ['nullable', 'uuid'],
            'service_uuid' => ['required', 'uuid', 'exists:services,uuid'],
            'staff_uuid' => ['nullable', 'uuid', 'exists:staff,uuid'],
            'scheduled_at' => ['required', 'date', 'after:now'],
        ];
    }
}
