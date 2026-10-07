<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Http\Resources\UserResource;
use App\Services\Interfaces\AuthServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Session lifecycle only — login/logout/refresh/forgot/reset. Self-service
 * profile management (view/update/change password) lives in
 * ProfileController, kept separate since it's a different concern once a
 * session already exists.
 */
class AuthController extends Controller
{
    public function __construct(private readonly AuthServiceInterface $authService) {}

    public function login(LoginRequest $request): JsonResponse
    {
        $result = $this->authService->login(
            $request->string('email')->toString(),
            $request->string('password')->toString(),
            $request->boolean('remember'),
            $request->string('client', 'admin')->toString(),
        );

        return $this->success([
            'user' => new UserResource($result['user']),
            'token' => $result['token'],
            'expires_at' => $result['expires_at']?->toIso8601String(),
        ], 'Logged in successfully.');
    }

    public function logout(Request $request): JsonResponse
    {
        $this->authService->logout($request->user());

        return $this->success(null, 'Logged out successfully.');
    }

    public function refresh(Request $request): JsonResponse
    {
        $result = $this->authService->refresh($request->user());

        return $this->success([
            'token' => $result['token'],
            'expires_at' => $result['expires_at']?->toIso8601String(),
        ], 'Token refreshed successfully.');
    }

    public function me(Request $request): JsonResponse
    {
        return $this->success(new UserResource($request->user()->load('branch')), 'Authenticated user.');
    }

    public function forgotPassword(ForgotPasswordRequest $request): JsonResponse
    {
        $this->authService->forgotPassword($request->string('email')->toString());

        return $this->success(null, 'If an account with that email exists, a password reset link has been sent.');
    }

    public function resetPassword(ResetPasswordRequest $request): JsonResponse
    {
        $this->authService->resetPassword($request->validated());

        return $this->success(null, 'Password reset successfully. Please log in with your new password.');
    }
}
