<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\Branch;
use Illuminate\Database\Eloquent\Collection;

interface BranchRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid, bool $withTrashed = false): ?Branch;

    /** @return Collection<int, Branch> every branch, ordered, for pickers/switchers */
    public function options(bool $activeOnly = false): Collection;

    public function codeExists(string $code): bool;

    public function slugExists(string $slug, ?int $ignoreId = null): bool;

    /** Whether the branch owns any operational history (staff, bookings, sales, expenses). */
    public function hasHistory(int $branchId): bool;
}
