<?php

declare(strict_types=1);

namespace App\Http\Requests\Auth;

use App\Services\AuthService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class LoginRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
            'remember' => ['sometimes', 'boolean'],
            // Which app is signing in — the web admin panel (Super Admin
            // only) or a branch's desktop POS. Defaults to the admin panel.
            'client' => ['sometimes', Rule::in(AuthService::CLIENTS)],
        ];
    }
}
