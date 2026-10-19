<?php

declare(strict_types=1);

namespace App\Http\Requests\Pos;

use App\Rules\ClientPhone;
use Illuminate\Foundation\Http\FormRequest;

/** A phone/walk-in booking taken at the branch till (PosService::book()). */
class PosBookRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'email' => $this->email === '' ? null : $this->email,
            'notes' => $this->notes === '' ? null : $this->notes,
            'staff_uuid' => $this->staff_uuid === '' ? null : $this->staff_uuid,
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:32', new ClientPhone],
            'email' => ['nullable', 'email', 'max:255'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'staff_uuid' => ['nullable', 'uuid', 'exists:staff,uuid'],
            'scheduled_at' => ['required', 'date'],
            'service_uuids' => ['required', 'array', 'min:1'],
            'service_uuids.*' => ['uuid', 'exists:services,uuid'],
        ];
    }
}
