<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

interface AuthServiceInterface
{
    /**
     * @return array{user: User, token: string, expires_at: ?Carbon}
     *
     * @throws ValidationException if credentials don't match
     */
    /**
     * @param  string  $client  AuthService::CLIENT_ADMIN | AuthService::CLIENT_POS — which app is
     *                          signing in; the admin panel only admits Super Admins.
     */
    public function login(string $email, string $password, bool $remember, string $client = 'admin'): array;

    /** Revokes only the token the current request authenticated with. */
    public function logout(User $user): void;

    /**
     * Revokes the token the request authenticated with and issues a new
     * one with a freshly-extended expiry, preserving whether the original
     * login was a "remember me" session.
     *
     * @return array{token: string, expires_at: ?Carbon}
     */
    public function refresh(User $user): array;

    /**
     * No-ops silently for an email with no matching account — the caller
     * always gets the same "check your email" response either way, so a
     * client can't use this endpoint to enumerate registered admins.
     */
    public function forgotPassword(string $email): void;

    /**
     * @param  array{token: string, email: string, password: string, password_confirmation: string}  $credentials
     *
     * @throws ValidationException if the token is invalid/expired
     */
    public function resetPassword(array $credentials): void;

    /**
     * Updates the password and revokes every other active token, so a
     * password change forces re-authentication on any other device/session.
     */
    public function changePassword(User $user, string $newPassword): void;

    /**
     * @param  array{name: string, email: string, phone?: ?string}  $data
     */
    public function updateProfile(User $user, array $data): User;
}
