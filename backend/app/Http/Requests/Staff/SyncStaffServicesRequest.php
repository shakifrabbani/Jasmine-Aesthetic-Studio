<?php

declare(strict_types=1);

namespace App\Http\Requests\Staff;

use Illuminate\Foundation\Http\FormRequest;

class SyncStaffServicesRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'service_uuids' => ['present', 'array'],
            'service_uuids.*' => ['uuid', 'exists:services,uuid'],
        ];
    }
}
