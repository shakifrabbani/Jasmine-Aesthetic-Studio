<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\FeatureItem;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

interface FeatureItemRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid, bool $withTrashed = false): ?FeatureItem;

    public function updateByUuid(string $uuid, array $attributes): FeatureItem;

    public function deleteByUuid(string $uuid): bool;

    public function restoreByUuid(string $uuid): bool;

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator;

    /** Scoped per group — About's Features and Why Choose Us order independently. */
    public function nextDisplayOrder(string $group): int;

    /** @param  string[]  $orderedUuids */
    public function reorder(array $orderedUuids): void;

    /** Active items in a group, in display order — for the public API. */
    public function activeOrderedByGroup(string $group): Collection;
}
