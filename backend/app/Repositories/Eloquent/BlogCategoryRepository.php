<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\BlogCategory;
use App\Repositories\Interfaces\BlogCategoryRepositoryInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;

class BlogCategoryRepository extends BaseRepository implements BlogCategoryRepositoryInterface
{
    protected array $searchable = ['name', 'slug'];

    protected array $filterable = ['status'];

    protected array $sortable = ['name', 'created_at'];

    public function __construct(BlogCategory $model)
    {
        parent::__construct($model);
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?BlogCategory
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var BlogCategory|null */
        return $query->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): BlogCategory
    {
        $category = $this->findByUuid($uuid);

        if (! $category) {
            throw (new ModelNotFoundException)->setModel(BlogCategory::class, [$uuid]);
        }

        $category->update($attributes);

        return $category->fresh() ?? $category;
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

    public function slugExists(string $slug, ?string $exceptUuid = null): bool
    {
        return $this->model->newQuery()
            ->withTrashed()
            ->where('slug', $slug)
            ->when($exceptUuid, fn ($query) => $query->where('uuid', '!=', $exceptUuid))
            ->exists();
    }
}
