<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\User\ResetUserPasswordRequest;
use App\Http\Requests\User\StoreUserRequest;
use App\Http\Requests\User\UpdateUserRequest;
use App\Http\Resources\UserResource;
use App\Services\Interfaces\UserManagementServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Super Admin only — the admin-panel "Branch Admins" screen: who can sign
 * in, as what, and for which branch. See UserManagementService for the
 * guard rails (no self-lockout, always one active Super Admin, ...).
 */
class UserController extends Controller
{
    public function __construct(private readonly UserManagementServiceInterface $users) {}

    public function index(): JsonResponse
    {
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(UserResource::collection($this->users->list(request()->user(), $perPage)), 'Users retrieved successfully.');
    }

    public function show(string $user): JsonResponse
    {
        return $this->success(new UserResource($this->users->find($user, request()->user())), 'User retrieved successfully.');
    }

    public function store(StoreUserRequest $request): JsonResponse
    {
        $user = $this->users->create($request->validated(), $request->user());

        return $this->created(new UserResource($user), 'Account created successfully.');
    }

    public function update(UpdateUserRequest $request, string $user): JsonResponse
    {
        $updated = $this->users->update($user, $request->validated(), $request->user());

        return $this->success(new UserResource($updated), 'Account updated successfully.');
    }

    public function resetPassword(ResetUserPasswordRequest $request, string $user): JsonResponse
    {
        $updated = $this->users->resetPassword($user, $request->validated('password'), $request->user());

        return $this->success(new UserResource($updated), 'Password reset — the account has been signed out everywhere.');
    }

    public function destroy(Request $request, string $user): JsonResponse
    {
        $this->users->delete($user, $request->user());

        return $this->deleted('Account deleted successfully.');
    }
}
