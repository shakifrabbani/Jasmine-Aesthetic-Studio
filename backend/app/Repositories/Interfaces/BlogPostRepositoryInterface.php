<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\BlogPost;
use Illuminate\Pagination\LengthAwarePaginator;

interface BlogPostRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid, bool $withTrashed = false): ?BlogPost;

    public function updateByUuid(string $uuid, array $attributes): BlogPost;

    public function deleteByUuid(string $uuid): bool;

    public function restoreByUuid(string $uuid): bool;

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator;

    public function slugExists(string $slug, ?string $exceptUuid = null): bool;

    public function nextDisplayOrder(): int;

    /** @param  string[]  $orderedUuids */
    public function reorder(array $orderedUuids): void;
}
