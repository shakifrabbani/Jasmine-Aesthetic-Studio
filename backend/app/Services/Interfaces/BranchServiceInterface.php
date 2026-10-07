<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Branch;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Validation\ValidationException;

interface BranchServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    /** @return Collection<int, Branch> */
    public function options(bool $activeOnly = false): Collection;

    public function find(string $uuid): Branch;

    public function create(array $data, ?User $actor): Branch;

    /** The branch code is fixed at creation and is never changed here. */
    public function update(string $uuid, array $data, ?User $actor): Branch;

    /** Activating/deactivating; deactivating also signs the branch's admins out everywhere. */
    public function setStatus(string $uuid, string $status, ?User $actor): Branch;

    /**
     * Only a branch with no operational history may be deleted — anything
     * else must be deactivated, so its sales/expense history stays intact.
     *
     * @throws ValidationException
     */
    public function delete(string $uuid, ?User $actor): void;

    /**
     * Side-by-side KPIs for every branch — the Super Admin's
     * "how is each branch doing today/this month" view.
     *
     * @return array<int, array<string, mixed>>
     */
    public function overview(): array;
}
