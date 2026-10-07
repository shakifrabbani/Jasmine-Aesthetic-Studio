<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\Service;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * BaseRepositoryInterface's find/update/delete key on the internal `id` —
 * Service is uuid-addressed everywhere outside this layer (HasUuid), so
 * every method here takes a uuid instead and resolves the id internally.
 */
interface ServiceRepositoryInterface extends BaseRepositoryInterface
{
    /** paginate(), on a base query narrowed by $scope (salon menu / one branch's menu). */
    public function paginateScoped(int $perPage, callable $scope): LengthAwarePaginator;

    public function findByUuid(string $uuid, bool $withTrashed = false): ?Service;

    public function updateByUuid(string $uuid, array $attributes): Service;

    public function deleteByUuid(string $uuid): bool;

    public function restoreByUuid(string $uuid): bool;

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator;

    /** @param  string[]  $uuids */
    public function bulkDeleteByUuids(array $uuids): int;

    /** @param  string[]  $uuids */
    public function bulkUpdateStatusByUuids(array $uuids, string $status): int;

    public function slugExists(string $slug, ?string $exceptUuid = null): bool;

    /** @return string[] */
    public function distinctCategories(): array;

    /**
     * @param  string[]  $uuids
     * @return int[]
     */
    public function findIdsByUuids(array $uuids): array;
}
