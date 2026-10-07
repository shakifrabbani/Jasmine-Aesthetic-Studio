<?php

declare(strict_types=1);

namespace App\Http\Requests\Staff;

use App\Enums\StaffStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreStaffRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** Empty-string-on-multipart normalization — see Service/Category requests for why. */
    protected function prepareForValidation(): void
    {
        $this->merge([
            'branch_uuid' => $this->branch_uuid === '' ? null : $this->branch_uuid,
            'email' => $this->email === '' ? null : $this->email,
            'phone' => $this->phone === '' ? null : $this->phone,
            'hired_at' => $this->hired_at === '' ? null : $this->hired_at,
            'experience_years' => $this->experience_years === '' ? null : $this->experience_years,
            'salary' => $this->salary === '' ? null : $this->salary,
            'specialization' => $this->specialization === '' ? null : $this->specialization,
            'working_hours_start' => $this->working_hours_start === '' ? null : $this->working_hours_start,
            'working_hours_end' => $this->working_hours_end === '' ? null : $this->working_hours_end,
            'display_order' => $this->display_order === '' ? null : $this->display_order,
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'branch_uuid' => ['nullable', 'uuid', 'exists:branches,uuid'],
            'name' => ['required', 'string', 'max:255'],
            'email' => ['nullable', 'email', Rule::unique('staff', 'email')],
            'phone' => ['nullable', 'string', 'max:32'],
            'designation' => ['nullable', 'string', 'max:255'],
            'experience_years' => ['nullable', 'integer', 'min:0', 'max:80'],
            'salary' => ['nullable', 'numeric', 'min:0', 'max:9999999.99'],
            'specialization' => ['nullable', 'string', 'max:255'],
            'working_hours_start' => ['nullable', 'date_format:H:i'],
            'working_hours_end' => ['nullable', 'date_format:H:i', 'after:working_hours_start'],
            'hired_at' => ['nullable', 'date'],
            'status' => ['required', Rule::in(StaffStatus::values())],
            'photo' => ['nullable', 'image', 'max:5120'],
            'is_featured' => ['sometimes', 'boolean'],
            'display_order' => ['nullable', 'integer', 'min:0'],
        ];
    }
}
