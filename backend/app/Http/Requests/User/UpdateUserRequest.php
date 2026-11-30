<?php

declare(strict_types=1);

namespace App\Http\Requests\User;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Password changes go through the dedicated reset-password endpoint, not here. */
class UpdateUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'phone' => $this->phone === '' ? null : $this->phone,
            'branch_uuid' => $this->branch_uuid === '' ? null : $this->branch_uuid,
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $userId = User::query()->where('uuid', $this->route('user'))->value('id');

        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($userId)],
            'phone' => ['nullable', 'string', 'max:32'],
            'role' => ['required', Rule::in(UserRole::values())],
            // The Super Admin picks the branch for a branch account; a Branch
            // Admin's POS logins always go to their own branch (service-side).
            'branch_uuid' => [
                'nullable',
                Rule::requiredIf(fn () => $this->user()?->isSuperAdmin() && in_array($this->input('role'), [UserRole::BranchAdmin->value, UserRole::PosUser->value], true)),
                'uuid',
                Rule::exists('branches', 'uuid')->whereNull('deleted_at'),
            ],
            'is_active' => ['sometimes', 'boolean'],
            // Billing tabs this POS login may hold at once (null = the default).
            'pos_tab_limit' => ['nullable', 'integer', 'min:1', 'max:'.(int) config('pos.tabs.max', 50)],
            // The POS login may also bill the skin clinic. Only the Super Admin
            // decides it (UserManagementService ignores it from anyone else).
            'pos_clinic' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'branch_uuid.required' => 'Choose the branch this account belongs to.',
        ];
    }
}
