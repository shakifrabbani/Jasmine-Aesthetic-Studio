<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\Category;

interface CategoryRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid): ?Category;

    public function updateByUuid(string $uuid, array $attributes): Category;

    public function deleteByUuid(string $uuid): bool;

    /** @param  string[]  $uuids */
    public function bulkDeleteByUuids(array $uuids): int;

    /** @param  string[]  $uuids */
    public function bulkUpdateStatusByUuids(array $uuids, string $status): int;

    public function slugExists(string $slug, ?string $exceptUuid = null): bool;
}
