<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\Gallery;
use Illuminate\Pagination\LengthAwarePaginator;

interface GalleryRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid, bool $withTrashed = false): ?Gallery;

    public function updateByUuid(string $uuid, array $attributes): Gallery;

    public function deleteByUuid(string $uuid): bool;

    public function restoreByUuid(string $uuid): bool;

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator;

    /** @return string[] */
    public function distinctCategories(): array;

    public function nextDisplayOrder(): int;

    /** @param  string[]  $orderedUuids */
    public function reorder(array $orderedUuids): void;
}
