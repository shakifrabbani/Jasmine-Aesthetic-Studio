<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\UserRole;
use App\Models\Branch;
use App\Models\User;
use App\Repositories\Interfaces\UserRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\UserManagementServiceInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Validation\ValidationException;

/**
 * Who manages which accounts:
 * - the Super Admin manages every account — Super Admins, Branch Admins and
 *   every branch's POS logins;
 * - a Branch Admin manages only their own branch's POS logins. Anything else
 *   is invisible to them (404), and whatever they send, a login they create
 *   is always a POS login for their own branch.
 *
 * Guard rails, all enforced here rather than trusted to the UI:
 * - a branch account (Branch Admin / POS login) always has exactly one
 *   existing branch; a Super Admin never has one;
 * - nobody can deactivate, demote or delete their own account;
 * - there is always at least one active Super Admin left;
 * - any change to an account's access signs out its open sessions (a till's
 *   never-expiring POS session included).
 */
final class UserManagementService implements UserManagementServiceInterface
{
    public function __construct(
        private readonly UserRepositoryInterface $repository,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function list(User $actor, int $perPage = 15): LengthAwarePaginator
    {
        return $actor->isSuperAdmin()
            ? $this->repository->paginate($perPage)
            : $this->repository->paginateWithin($perPage, $actor->branch_id, [UserRole::PosUser]);
    }

    public function find(string $uuid, User $actor): User
    {
        $user = $this->repository->findByUuid($uuid);

        if (! $user || ! $this->manages($actor, $user)) {
            throw (new ModelNotFoundException)->setModel(User::class, [$uuid]);
        }

        return $user;
    }

    public function create(array $data, User $actor): User
    {
        $role = $this->roleFor($actor, $data['role'] ?? null);

        /** @var User $user */
        $user = $this->repository->create([
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'] ?? null,
            'password' => $data['password'],
            'role' => $role->value,
            'branch_id' => $this->branchIdFor($actor, $role, $data['branch_uuid'] ?? null),
            'is_active' => $data['is_active'] ?? true,
            'pos_tab_limit' => $role === UserRole::PosUser ? ($data['pos_tab_limit'] ?? null) : null,
            'pos_clinic' => $role === UserRole::PosUser && $actor->isSuperAdmin() && (bool) ($data['pos_clinic'] ?? false),
            'email_verified_at' => now(),
        ]);

        $user = $this->find($user->uuid, $actor);
        $where = $user->branch ? " for {$user->branch->name}" : '';
        $this->activityLog->log($actor, 'user.created', "{$role->label()} account \"{$user->name}\" created{$where}", $user);

        return $user;
    }

    public function update(string $uuid, array $data, User $actor): User
    {
        $user = $this->find($uuid, $actor);
        $role = $actor->isSuperAdmin() ? $this->roleFor($actor, $data['role'] ?? $user->role->value) : $user->role;
        $isActive = array_key_exists('is_active', $data) ? (bool) $data['is_active'] : $user->is_active;

        $this->guardSelfAndLastSuperAdmin($user, $actor, $role, $isActive);
        if (isset($data['email']) && strcasecmp($data['email'], $user->email) !== 0) {
            // A reset link goes to the email, so changing it is taking the login over.
            $this->guardClinicLogin($user, $actor, 'email');
        }

        $branchId = match (true) {
            ! $role->isBranchBound() => null,
            ! $actor->isSuperAdmin() => $actor->branch_id,
            array_key_exists('branch_uuid', $data) && $data['branch_uuid'] !== null => $this->branchIdFor($actor, $role, $data['branch_uuid']),
            default => $user->branch_id,
        };

        if ($role->isBranchBound() && $branchId === null) {
            throw ValidationException::withMessages(['branch_uuid' => ["A {$role->label()} must be assigned to a branch."]]);
        }

        $accessChanged = $role !== $user->role || $branchId !== $user->branch_id || $isActive !== $user->is_active;

        $this->repository->update($user->id, [
            ...Arr::only($data, ['name', 'email', 'phone']),
            'role' => $role->value,
            'branch_id' => $branchId,
            'is_active' => $isActive,
            // A tab allowance only means something for a POS login. Changing
            // it doesn't sign the till out: it takes effect when the till
            // next loads its session.
            'pos_tab_limit' => $role === UserRole::PosUser
                ? (array_key_exists('pos_tab_limit', $data) ? $data['pos_tab_limit'] : $user->pos_tab_limit)
                : null,
            // The skin clinic is not a Branch Admin's to hand out: only the
            // Super Admin changes it, and only a POS login can have it.
            'pos_clinic' => $role === UserRole::PosUser
                && ($actor->isSuperAdmin() && array_key_exists('pos_clinic', $data) ? (bool) $data['pos_clinic'] : (bool) $user->pos_clinic),
        ]);

        // Whatever the account could do a moment ago, it may not be allowed
        // to now — make every open session (admin panel or till) sign in
        // again against the new role/branch/active state.
        if ($accessChanged) {
            $user->tokens()->delete();
        }

        $user = $this->find($uuid, $actor);
        $this->activityLog->log($actor, 'user.updated', "Account \"{$user->name}\" was updated", $user);

        return $user;
    }

    public function resetPassword(string $uuid, string $password, User $actor): User
    {
        $user = $this->find($uuid, $actor);
        $this->guardClinicLogin($user, $actor, 'password');

        $this->repository->update($user->id, ['password' => $password]);
        $user->tokens()->delete();

        $this->activityLog->log($actor, 'user.password_reset', "Password reset for \"{$user->name}\"", $user);

        return $this->find($uuid, $actor);
    }

    /** A login that also bills the skin clinic is the Super Admin's to hand over: a Branch Admin must not be able to sign in as it. */
    private function guardClinicLogin(User $user, User $actor, string $field): void
    {
        if ($user->pos_clinic && ! $actor->isSuperAdmin()) {
            throw ValidationException::withMessages([$field => ['This login also bills the skin clinic, so only the Super Admin can change its sign-in details.']]);
        }
    }

    public function delete(string $uuid, User $actor): void
    {
        $user = $this->find($uuid, $actor);

        if ($user->is($actor)) {
            throw ValidationException::withMessages(['user' => ['You cannot delete your own account.']]);
        }

        if ($user->isSuperAdmin() && $user->is_active && $this->repository->countActiveSuperAdmins($user->id) === 0) {
            throw ValidationException::withMessages(['user' => ['At least one active Super Admin must remain.']]);
        }

        $user->tokens()->delete();
        $this->repository->delete($user->id);

        $this->activityLog->log($actor, 'user.deleted', "Account \"{$user->name}\" was deleted");
    }

    /** The Super Admin manages every studio account; a Branch Admin only their own branch's POS logins. */
    private function manages(User $actor, User $user): bool
    {
        if ($user->role === UserRole::ClinicStaff) {
            return false;
        }

        if ($actor->isSuperAdmin()) {
            return true;
        }

        return $actor->isBranchAdmin() && $user->isPosUser() && $user->branch_id === $actor->branch_id;
    }

    private function roleFor(User $actor, ?string $requested): UserRole
    {
        if (! $actor->isSuperAdmin()) {
            if ($requested !== null && $requested !== UserRole::PosUser->value) {
                throw ValidationException::withMessages(['role' => ['Branch admins can only create POS logins.']]);
            }

            return UserRole::PosUser;
        }

        return UserRole::from((string) $requested);
    }

    private function branchIdFor(User $actor, UserRole $role, ?string $branchUuid): ?int
    {
        if (! $role->isBranchBound()) {
            return null;
        }

        // A Branch Admin's logins always belong to their own branch.
        if (! $actor->isSuperAdmin()) {
            return $actor->branch_id;
        }

        if (! $branchUuid) {
            throw ValidationException::withMessages(['branch_uuid' => ["A {$role->label()} must be assigned to a branch."]]);
        }

        return Branch::query()->where('uuid', $branchUuid)->value('id')
            ?? throw ValidationException::withMessages(['branch_uuid' => ['The selected branch does not exist.']]);
    }

    private function guardSelfAndLastSuperAdmin(User $user, User $actor, UserRole $newRole, bool $newIsActive): void
    {
        if ($user->is($actor) && ($newRole !== $user->role || ! $newIsActive)) {
            throw ValidationException::withMessages(['user' => ['You cannot change your own role or deactivate your own account.']]);
        }

        $losesSuperAdmin = $user->isSuperAdmin() && $user->is_active
            && ($newRole !== UserRole::SuperAdmin || ! $newIsActive);

        if ($losesSuperAdmin && $this->repository->countActiveSuperAdmins($user->id) === 0) {
            throw ValidationException::withMessages(['user' => ['At least one active Super Admin must remain.']]);
        }
    }
}
