<?php

declare(strict_types=1);

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class ForgotPasswordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Deliberately no `exists:users,email` rule — validating existence here
     * would let a client enumerate registered admin emails via a 422
     * response. AuthService::forgotPassword() handles an unknown email by
     * silently no-op'ing instead, so the response is identical either way.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'email' => ['required', 'email'],
        ];
    }
}
