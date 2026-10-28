<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\Category;
use App\Repositories\Interfaces\CategoryRepositoryInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;

class CategoryRepository extends BaseRepository implements CategoryRepositoryInterface
{
    protected array $searchable = ['name', 'slug'];

    protected array $filterable = ['status'];

    protected array $sortable = ['display_order', 'name', 'created_at'];

    /** Menu order, the order the till and the website show them in. */
    protected string $defaultSortColumn = 'display_order';

    protected string $defaultSortDirection = 'asc';

    public function __construct(Category $model)
    {
        parent::__construct($model);
    }

    /** With how many services each one holds — the admin list shows it, and a category in use can't be deleted. */
    public function paginate(int $perPage = 15, array $columns = ['*']): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery()->withCount('services'))
            ->paginate($perPage, $columns)
            ->withQueryString();
    }

    public function findByUuid(string $uuid): ?Category
    {
        /** @var Category|null */
        return $this->model->newQuery()->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): Category
    {
        $category = $this->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Category::class, [$uuid]);

        $category->update($attributes);

        return $category->fresh() ?? $category;
    }

    public function deleteByUuid(string $uuid): bool
    {
        return (bool) $this->findByUuid($uuid)?->delete();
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
}
