<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\Service;
use App\Repositories\Interfaces\ServiceRepositoryInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;

class ServiceRepository extends BaseRepository implements ServiceRepositoryInterface
{
    protected array $searchable = ['name', 'category', 'slug'];

    protected array $filterable = ['status', 'category', 'gender', 'is_featured'];

    protected array $sortable = ['name', 'price', 'duration_minutes', 'created_at'];

    /**
     * "Deals & Packages" is just a Service row scoped to this category (see
     * DealsListPage.jsx on the admin side, and DealsScreen.jsx on the
     * kiosk), but it has its own dedicated management tab now — the general
     * Services list should never show them too, or every deal appears
     * twice. Only excluded when the request isn't itself asking for that
     * category (i.e. the Deals tab's own `filter[category]=Deals &
     * Packages` request still works normally).
     */
    private const string DEALS_CATEGORY = Service::DEALS_CATEGORY;

    public function __construct(Service $model)
    {
        parent::__construct($model);
    }

    protected function applyFilters(Builder $query): Builder
    {
        $query = parent::applyFilters($query);

        $requestedCategory = request()->query('filter')['category'] ?? null;

        if ($requestedCategory !== self::DEALS_CATEGORY) {
            $query->where('category', '!=', self::DEALS_CATEGORY);
        }

        return $query;
    }

    public function paginateScoped(int $perPage, callable $scope): LengthAwarePaginator
    {
        return $this->applyQuery($scope($this->model->newQuery()->with('branch')))
            ->paginate($perPage)
            ->withQueryString();
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?Service
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var Service|null */
        return $query->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): Service
    {
        $service = $this->findByUuid($uuid);

        if (! $service) {
            throw (new ModelNotFoundException)->setModel(Service::class, [$uuid]);
        }

        $service->update($attributes);

        return $service->fresh() ?? $service;
    }

    public function deleteByUuid(string $uuid): bool
    {
        return (bool) $this->findByUuid($uuid)?->delete();
    }

    public function restoreByUuid(string $uuid): bool
    {
        return (bool) $this->findByUuid($uuid, withTrashed: true)?->restore();
    }

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery()->onlyTrashed())
            ->paginate($perPage)
            ->withQueryString();
    }

    public function bulkDeleteByUuids(array $uuids): int
    {
        return $this->model->newQuery()->whereIn('uuid', $uuids)->delete();
    }

    public function bulkUpdateStatusByUuids(array $uuids, string $status): int
    {
        return $this->model->newQuery()->whereIn('uuid', $uuids)->update(['status' => $status]);
    }

    public function slugExists(string $slug, ?string $exceptUuid = null): bool
    {
        return $this->model->newQuery()
            ->withTrashed()
            ->where('slug', $slug)
            ->when($exceptUuid, fn ($query) => $query->where('uuid', '!=', $exceptUuid))
            ->exists();
    }

    public function distinctCategories(): array
    {
        return $this->model->newQuery()
            ->whereNotNull('category')
            ->distinct()
            ->orderBy('category')
            ->pluck('category')
            ->all();
    }

    public function findIdsByUuids(array $uuids): array
    {
        return $this->model->newQuery()->whereIn('uuid', $uuids)->pluck('id')->all();
    }
}
