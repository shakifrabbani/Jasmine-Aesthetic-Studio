<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\User;
use App\Repositories\Interfaces\UserRepositoryInterface;
use App\Services\Interfaces\AuthServiceInterface;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

/**
 * Sanctum has no native "refresh token" concept — a token is either valid
 * or it isn't. "Refresh" here means: revoke the token the request
 * authenticated with and issue a fresh one with a renewed expiry, so a
 * client that calls this periodically gets a sliding session instead of a
 * hard cutoff at the original expiry.
 *
 * Which client a token belongs to (web admin panel vs. a branch's desktop
 * POS) and which duration to renew for (session vs. remember-me) are both
 * read back from the current token's *name* (see TOKEN_NAMES) rather than
 * abilities — Sanctum's `can()` treats the '*' wildcard ability (every
 * token here has it) as satisfying *any* ability check, so an ability
 * would never actually distinguish anything.
 *
 * Who may sign in where:
 * - admin panel → Super Admins only. Branch Admins are turned away with a
 *   pointer to their POS app (the panel is the owner's control centre).
 * - desktop POS → Branch Admins (pinned to their branch) and Super Admins
 *   (who then pick a branch to operate).
 */
final class AuthService implements AuthServiceInterface
{
    public const string CLIENT_ADMIN = 'admin';

    public const string CLIENT_POS = 'pos';

    public const array CLIENTS = [self::CLIENT_ADMIN, self::CLIENT_POS];

    private const int ADMIN_SESSION_HOURS = 8;

    private const int REMEMBER_ME_DAYS = 30;

    /** @var array<string, array{session: string, remember: string}> */
    private const array TOKEN_NAMES = [
        self::CLIENT_ADMIN => ['session' => 'admin-panel-session', 'remember' => 'admin-panel-remember'],
        // A till signs in once and stays signed in (no expiry) until its POS
        // login is changed, reset or switched off — every one of those
        // revokes the token (see UserManagementService).
        self::CLIENT_POS => ['session' => 'pos-device', 'remember' => 'pos-device'],
    ];

    public function __construct(private readonly UserRepositoryInterface $userRepository) {}

    public function login(string $email, string $password, bool $remember, string $client = self::CLIENT_ADMIN): array
    {
        $user = $this->userRepository->findByEmail($email);

        if (! $user || ! Hash::check($password, $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['These credentials do not match our records.'],
            ]);
        }

        // Only reached with the correct password, so these specific
        // messages don't help anyone probe which emails have accounts.
        $this->assertMaySignIn($user, $client);

        $expiresAt = $this->expiryFor($client, $remember);
        $token = $user->createToken($this->tokenNameFor($client, $remember), ['*'], $expiresAt);

        /** @var User $user */
        $user = $this->userRepository->update($user->id, ['last_login_at' => Carbon::now()]);

        return ['user' => $user->load('branch'), 'token' => $token->plainTextToken, 'expires_at' => $expiresAt];
    }

    public function logout(User $user): void
    {
        $user->currentAccessToken()->delete();
    }

    public function refresh(User $user): array
    {
        /** @var PersonalAccessToken $currentToken */
        $currentToken = $user->currentAccessToken();
        [$client, $remember] = $this->parseTokenName($currentToken->name);
        $currentToken->delete();

        $expiresAt = $this->expiryFor($client, $remember);
        $token = $user->createToken($this->tokenNameFor($client, $remember), ['*'], $expiresAt);

        return ['token' => $token->plainTextToken, 'expires_at' => $expiresAt];
    }

    public function forgotPassword(string $email): void
    {
        // Status (INVALID_USER vs RESET_LINK_SENT) is deliberately ignored —
        // the controller responds identically either way so this endpoint
        // can't be used to test which emails have an admin account.
        Password::broker('users')->sendResetLink(['email' => $email]);
    }

    public function resetPassword(array $credentials): void
    {
        $status = Password::broker('users')->reset(
            Arr::only($credentials, ['email', 'password', 'password_confirmation', 'token']),
            function (User $user, string $password): void {
                $this->userRepository->update($user->id, ['password' => $password]);

                // A reset means "I lost control of my password" — every
                // existing token, on every device, should stop working.
                $user->tokens()->delete();

                event(new PasswordReset($user));
            },
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['email' => [__($status)]]);
        }
    }

    public function changePassword(User $user, string $newPassword): void
    {
        $this->userRepository->update($user->id, ['password' => $newPassword]);

        /** @var PersonalAccessToken $currentToken */
        $currentToken = $user->currentAccessToken();
        $user->tokens()->where('id', '!=', $currentToken->id)->delete();
    }

    public function updateProfile(User $user, array $data): User
    {
        /** @var User */
        return $this->userRepository->update($user->id, Arr::only($data, ['name', 'email', 'phone']))->load('branch');
    }

    private function assertMaySignIn(User $user, string $client): void
    {
        if (! $user->is_active) {
            throw ValidationException::withMessages([
                'email' => ['This account has been deactivated. Please contact the Super Admin.'],
            ]);
        }

        // Web admin panel: the owner and Branch Admins. Desktop till: POS
        // logins only — admin credentials are never typed into a shared till.
        if ($client === self::CLIENT_ADMIN && $user->isPosUser()) {
            throw ValidationException::withMessages([
                'email' => ['This is a POS login — use it in your branch\'s POS desktop app.'],
            ]);
        }

        if ($client === self::CLIENT_POS && ! $user->isPosUser()) {
            throw ValidationException::withMessages([
                'email' => ['Admin accounts sign in on the web admin panel. Use the POS login your branch admin created for this till.'],
            ]);
        }

        if (! $user->canOperate()) {
            throw ValidationException::withMessages([
                'email' => ['Your branch is currently inactive. Please contact the Super Admin.'],
            ]);
        }
    }

    /** null = never expires (a till's sign-in-once token). */
    private function expiryFor(string $client, bool $remember): ?Carbon
    {
        if ($client === self::CLIENT_POS) {
            return null;
        }

        return $remember
            ? Carbon::now()->addDays(self::REMEMBER_ME_DAYS)
            : Carbon::now()->addHours(self::ADMIN_SESSION_HOURS);
    }

    private function tokenNameFor(string $client, bool $remember): string
    {
        return self::TOKEN_NAMES[$client][$remember ? 'remember' : 'session'];
    }

    /** @return array{0: string, 1: bool} [client, remember] */
    private function parseTokenName(string $name): array
    {
        foreach (self::TOKEN_NAMES as $client => $names) {
            if ($name === $names['remember']) {
                return [$client, true];
            }
            if ($name === $names['session']) {
                return [$client, false];
            }
        }

        return [self::CLIENT_ADMIN, false];
    }
}
