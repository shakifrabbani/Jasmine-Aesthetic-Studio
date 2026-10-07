<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * Every domain repository (UserRepository, StaffRepository, ...) implements
 * this — controllers and services depend on the interface, never the
 * Eloquent implementation directly, so the persistence layer can be swapped
 * or mocked in tests without touching business logic.
 */
interface BaseRepositoryInterface
{
    public function all(array $columns = ['*']): Collection;

    /**
     * Paginated + searchable + filterable + sortable listing, driven by
     * query-string params: ?search=, ?sort_by=, ?sort_dir=, and
     * ?filter[column]=value — each repository whitelists which columns are
     * actually searchable/filterable/sortable (see BaseRepository).
     */
    public function paginate(int $perPage = 15, array $columns = ['*']): LengthAwarePaginator;

    public function find(int|string $id, array $columns = ['*']): ?Model;

    public function findOrFail(int|string $id, array $columns = ['*']): Model;

    public function create(array $attributes): Model;

    public function update(int|string $id, array $attributes): Model;

    public function delete(int|string $id): bool;

    public function restore(int|string $id): bool;

    public function forceDelete(int|string $id): bool;
}
