<?php

declare(strict_types=1);

namespace App\Http\Requests\Staff;

use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;

class UpdateStaffWorkingHoursRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'hours' => ['present', 'array', 'max:7'],
            'hours.*.day_of_week' => ['required', 'integer', 'between:0,6', 'distinct'],
            'hours.*.start_time' => ['required', 'date_format:H:i'],
            'hours.*.end_time' => ['required', 'date_format:H:i'],
            'hours.*.break_start' => ['nullable', 'date_format:H:i'],
            'hours.*.break_end' => ['nullable', 'date_format:H:i'],
            'hours.*.is_available' => ['sometimes', 'boolean'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            foreach ($this->input('hours', []) as $index => $row) {
                $start = $row['start_time'] ?? null;
                $end = $row['end_time'] ?? null;
                if ($start && $end && $start >= $end) {
                    $validator->errors()->add("hours.{$index}.end_time", 'Must be after the start time.');
                }

                $breakStart = $row['break_start'] ?? null;
                $breakEnd = $row['break_end'] ?? null;
                if ($breakStart && $breakEnd && $breakStart >= $breakEnd) {
                    $validator->errors()->add("hours.{$index}.break_end", 'Must be after the break start time.');
                }

                if ($start && $end && $breakStart && $breakEnd && ($breakStart < $start || $breakEnd > $end)) {
                    $validator->errors()->add("hours.{$index}.break_start", 'Break must fall within the working hours.');
                }
            }
        });
    }
}
