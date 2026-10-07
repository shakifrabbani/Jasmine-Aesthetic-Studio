<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\Gallery;
use App\Repositories\Interfaces\GalleryRepositoryInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class GalleryRepository extends BaseRepository implements GalleryRepositoryInterface
{
    protected array $searchable = ['title', 'category'];

    protected array $filterable = ['status', 'category', 'is_featured'];

    protected array $sortable = ['title', 'display_order', 'created_at'];

    // Curated display order by default now that drag-and-drop sorting
    // exists, same reasoning as PricingPlan/Testimonial/BlogPost.
    protected string $defaultSortColumn = 'display_order';

    protected string $defaultSortDirection = 'asc';

    public function __construct(Gallery $model)
    {
        parent::__construct($model);
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?Gallery
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var Gallery|null */
        return $query->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): Gallery
    {
        $gallery = $this->findByUuid($uuid);

        if (! $gallery) {
            throw (new ModelNotFoundException)->setModel(Gallery::class, [$uuid]);
        }

        $gallery->update($attributes);

        return $gallery->fresh() ?? $gallery;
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

    public function distinctCategories(): array
    {
        return $this->model->newQuery()
            ->distinct()
            ->orderBy('category')
            ->pluck('category')
            ->all();
    }

    public function nextDisplayOrder(): int
    {
        return ((int) $this->model->newQuery()->max('display_order')) + 1;
    }

    public function reorder(array $orderedUuids): void
    {
        DB::transaction(function () use ($orderedUuids): void {
            foreach ($orderedUuids as $index => $uuid) {
                $this->model->newQuery()->where('uuid', $uuid)->update(['display_order' => $index]);
            }
        });
    }
}
