<?php

declare(strict_types=1);

namespace App\Http\Requests\Public;

use Illuminate\Foundation\Http\FormRequest;

class StorePublicAppointmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'branch_uuid' => $this->branch_uuid === '' ? null : $this->branch_uuid,
            'email' => $this->email === '' ? null : $this->email,
            'notes' => $this->notes === '' ? null : $this->notes,
            'staff_uuid' => $this->staff_uuid === '' ? null : $this->staff_uuid,
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            // Which branch the guest is booking at. May be omitted only while
            // the salon has a single active branch — PublicBookingService
            // resolves (and rejects inactive/unknown branches) from here.
            'branch_uuid' => ['nullable', 'uuid'],
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:32'],
            'email' => ['nullable', 'email', 'max:255'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'staff_uuid' => ['nullable', 'uuid', 'exists:staff,uuid'],
            'scheduled_at' => ['required', 'date', 'after:now'],
            'service_uuids' => ['required', 'array', 'min:1'],
            'service_uuids.*' => ['uuid', 'exists:services,uuid'],
            // Hidden honeypot input — no real visitor ever fills a field
            // named "website" they can't see. `prohibited` fails whenever
            // it's present and non-empty, which is exactly the bot case.
            'website' => ['prohibited'],
        ];
    }
}
