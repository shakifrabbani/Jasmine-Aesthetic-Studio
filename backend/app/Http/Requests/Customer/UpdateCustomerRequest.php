<?php

declare(strict_types=1);

namespace App\Http\Requests\Customer;

use App\Enums\CustomerStatus;
use App\Enums\MembershipTier;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateCustomerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'email' => $this->email === '' ? null : $this->email,
            'date_of_birth' => $this->date_of_birth === '' ? null : $this->date_of_birth,
            'gender' => $this->gender === '' ? null : $this->gender,
            'address' => $this->address === '' ? null : $this->address,
            'city' => $this->city === '' ? null : $this->city,
            'notes' => $this->notes === '' ? null : $this->notes,
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:32'],
            'email' => ['nullable', 'email', Rule::unique('customers', 'email')->ignore($this->route('customer'), 'uuid')],
            'profile_image' => ['nullable', 'image', 'max:5120'],
            'date_of_birth' => ['nullable', 'date', 'before:today'],
            'gender' => ['nullable', Rule::in(['male', 'female', 'other'])],
            'address' => ['nullable', 'string', 'max:500'],
            'city' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'membership_tier' => ['required', Rule::in(MembershipTier::values())],
            'status' => ['sometimes', Rule::in(CustomerStatus::values())],
        ];
    }
}
