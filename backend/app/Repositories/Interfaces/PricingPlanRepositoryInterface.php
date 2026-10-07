<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\PricingPlan;
use Illuminate\Pagination\LengthAwarePaginator;

interface PricingPlanRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid, bool $withTrashed = false): ?PricingPlan;

    public function updateByUuid(string $uuid, array $attributes): PricingPlan;

    public function deleteByUuid(string $uuid): bool;

    public function restoreByUuid(string $uuid): bool;

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator;

    public function slugExists(string $slug, ?string $exceptUuid = null): bool;

    /** @param  string[]  $uuids */
    public function bulkDeleteByUuids(array $uuids): int;

    /** @param  string[]  $uuids */
    public function bulkUpdateStatusByUuids(array $uuids, string $status): int;

    public function nextDisplayOrder(): int;

    /** @param  string[]  $orderedUuids */
    public function reorder(array $orderedUuids): void;
}
