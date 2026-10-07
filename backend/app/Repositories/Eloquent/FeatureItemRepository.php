<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Enums\CmsStatus;
use App\Models\FeatureItem;
use App\Repositories\Interfaces\FeatureItemRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class FeatureItemRepository extends BaseRepository implements FeatureItemRepositoryInterface
{
    protected array $searchable = ['title', 'description'];

    protected array $filterable = ['status', 'group'];

    protected array $sortable = ['title', 'display_order', 'created_at'];

    protected string $defaultSortColumn = 'display_order';

    protected string $defaultSortDirection = 'asc';

    public function __construct(FeatureItem $model)
    {
        parent::__construct($model);
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?FeatureItem
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var FeatureItem|null */
        return $query->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): FeatureItem
    {
        $item = $this->findByUuid($uuid);

        if (! $item) {
            throw (new ModelNotFoundException)->setModel(FeatureItem::class, [$uuid]);
        }

        $item->update($attributes);

        return $item->fresh() ?? $item;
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

    public function nextDisplayOrder(string $group): int
    {
        return ((int) $this->model->newQuery()->where('group', $group)->max('display_order')) + 1;
    }

    public function reorder(array $orderedUuids): void
    {
        DB::transaction(function () use ($orderedUuids): void {
            foreach ($orderedUuids as $index => $uuid) {
                $this->model->newQuery()->where('uuid', $uuid)->update(['display_order' => $index]);
            }
        });
    }

    public function activeOrderedByGroup(string $group): Collection
    {
        return $this->model->newQuery()
            ->where('group', $group)
            ->where('status', CmsStatus::Active)
            ->orderBy('display_order')
            ->get();
    }
}
