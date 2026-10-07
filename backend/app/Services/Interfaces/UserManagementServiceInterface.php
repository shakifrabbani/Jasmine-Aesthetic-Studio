<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\User;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * Sign-in accounts: Super Admins, Branch Admins and POS logins. The Super
 * Admin manages all of them; a Branch Admin only their own branch's POS
 * logins (anything else is a 404 to them). Not to be confused with
 * StaffServiceInterface — salon staff records (nail technicians etc.) who
 * don't sign in to anything.
 */
interface UserManagementServiceInterface
{
    /** Only the accounts $actor manages. */
    public function list(User $actor, int $perPage = 15): LengthAwarePaginator;

    /** 404s for an account $actor doesn't manage. */
    public function find(string $uuid, User $actor): User;

    public function create(array $data, User $actor): User;

    /** Changing role/branch/active state signs the account out everywhere. */
    public function update(string $uuid, array $data, User $actor): User;

    /** Sets a new password and signs the account out on every device. */
    public function resetPassword(string $uuid, string $password, User $actor): User;

    public function delete(string $uuid, User $actor): void;
}
