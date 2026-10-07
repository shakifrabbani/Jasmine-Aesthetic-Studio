<?php

declare(strict_types=1);

namespace App\Http\Requests\Branch;

use App\Enums\BranchStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class StoreBranchRequest extends FormRequest
{
    private const array DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $nullIfBlank = fn (string $key) => $this->input($key) === '' ? null : $this->input($key);

        $this->merge([
            'code' => is_string($this->code) ? Str::upper(trim($this->code)) : $this->code,
            'phone' => $nullIfBlank('phone'),
            'email' => $nullIfBlank('email'),
            'address' => $nullIfBlank('address'),
            'city' => $nullIfBlank('city'),
            'map_url' => $nullIfBlank('map_url'),
            'receipt_footer' => $nullIfBlank('receipt_footer'),
            'display_order' => $nullIfBlank('display_order'),
            // An empty object/array from the form means "use the salon-wide
            // hours" — store null rather than an empty JSON blob.
            'business_hours' => empty($this->business_hours) ? null : $this->business_hours,
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'code' => $this->codeRules(),
            'phone' => ['nullable', 'string', 'max:32'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:100'],
            'map_url' => ['nullable', 'url', 'max:1000'],
            'receipt_footer' => ['nullable', 'string', 'max:500'],
            'status' => ['sometimes', Rule::in(BranchStatus::values())],
            'display_order' => ['nullable', 'integer', 'min:0'],
            // Same shape as Website Settings' business_hours:
            // {monday: {open: "10:00", close: "20:00", closed: false}, ...}
            'business_hours' => ['nullable', 'array'],
            'business_hours.*' => ['array'],
            'business_hours.*.closed' => ['sometimes', 'boolean'],
            'business_hours.*.open' => ['nullable', 'date_format:H:i'],
            'business_hours.*.close' => ['nullable', 'date_format:H:i'],
        ];
    }

    /**
     * Uppercase letters/digits only, 2–10 chars — it's printed at the front
     * of every invoice number the branch issues (e.g. GUL-2026-00001).
     *
     * @return array<int, mixed>
     */
    protected function codeRules(): array
    {
        return ['required', 'string', 'min:2', 'max:10', 'regex:/^[A-Z0-9]+$/', Rule::unique('branches', 'code')];
    }

    public function messages(): array
    {
        return [
            'code.regex' => 'The branch code may only contain letters and numbers (e.g. GUL or DHA2).',
            'code.unique' => 'This branch code is already in use (codes are never reused).',
        ];
    }

    public function after(): array
    {
        return [
            function ($validator): void {
                $hours = $this->input('business_hours');
                if (! is_array($hours)) {
                    return;
                }

                foreach ($hours as $day => $row) {
                    if (! in_array($day, self::DAYS, true)) {
                        $validator->errors()->add("business_hours.{$day}", 'Unknown day of the week.');

                        continue;
                    }
                    if (! is_array($row) || filter_var($row['closed'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
                        continue;
                    }
                    if (empty($row['open']) || empty($row['close'])) {
                        $validator->errors()->add("business_hours.{$day}.open", 'Opening and closing times are required unless the day is marked closed.');

                        continue;
                    }
                    if ($row['close'] <= $row['open']) {
                        $validator->errors()->add("business_hours.{$day}.close", 'Closing time must be after opening time.');
                    }
                }
            },
        ];
    }
}
