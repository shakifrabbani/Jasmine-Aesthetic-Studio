<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Pagination\LengthAwarePaginator;

interface UserRepositoryInterface extends BaseRepositoryInterface
{
    public function findByEmail(string $email): ?User;

    public function findByUuid(string $uuid): ?User;

    public function countActiveSuperAdmins(?int $excludingId = null): int;

    /**
     * Same as paginate(), limited to one branch's accounts of these roles.
     *
     * @param  UserRole[]  $roles
     */
    public function paginateWithin(int $perPage, ?int $branchId, array $roles): LengthAwarePaginator;
}
