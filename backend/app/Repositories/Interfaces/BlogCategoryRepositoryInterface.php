<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\BlogCategory;
use Illuminate\Pagination\LengthAwarePaginator;

interface BlogCategoryRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid, bool $withTrashed = false): ?BlogCategory;

    public function updateByUuid(string $uuid, array $attributes): BlogCategory;

    public function deleteByUuid(string $uuid): bool;

    public function restoreByUuid(string $uuid): bool;

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator;

    public function slugExists(string $slug, ?string $exceptUuid = null): bool;
}
