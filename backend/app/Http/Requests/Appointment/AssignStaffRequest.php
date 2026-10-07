<?php

declare(strict_types=1);

namespace App\Http\Requests\Appointment;

use Illuminate\Foundation\Http\FormRequest;

class AssignStaffRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            // Nullable and always present in the JSON body — null explicitly unassigns.
            'staff_uuid' => ['nullable', 'uuid', 'exists:staff,uuid'],
        ];
    }
}
