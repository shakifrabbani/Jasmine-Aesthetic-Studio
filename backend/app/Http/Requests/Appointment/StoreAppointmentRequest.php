<?php

declare(strict_types=1);

namespace App\Http\Requests\Appointment;

use Illuminate\Foundation\Http\FormRequest;

class StoreAppointmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'branch_uuid' => ['nullable', 'uuid', 'exists:branches,uuid'],
            'customer_uuid' => ['required', 'uuid', 'exists:customers,uuid'],
            'service_uuid' => ['required', 'uuid', 'exists:services,uuid'],
            'staff_uuid' => ['nullable', 'uuid', 'exists:staff,uuid'],
            'scheduled_at' => ['required', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
