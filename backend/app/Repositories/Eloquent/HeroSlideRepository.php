<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Enums\CmsStatus;
use App\Models\HeroSlide;
use App\Repositories\Interfaces\HeroSlideRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class HeroSlideRepository extends BaseRepository implements HeroSlideRepositoryInterface
{
    protected array $searchable = ['heading', 'highlighted_heading', 'badge_text'];

    protected array $filterable = ['status'];

    protected array $sortable = ['heading', 'display_order', 'created_at'];

    protected string $defaultSortColumn = 'display_order';

    protected string $defaultSortDirection = 'asc';

    public function __construct(HeroSlide $model)
    {
        parent::__construct($model);
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?HeroSlide
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var HeroSlide|null */
        return $query->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): HeroSlide
    {
        $slide = $this->findByUuid($uuid);

        if (! $slide) {
            throw (new ModelNotFoundException)->setModel(HeroSlide::class, [$uuid]);
        }

        $slide->update($attributes);

        return $slide->fresh() ?? $slide;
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

    public function activeOrdered(): Collection
    {
        return $this->model->newQuery()
            ->where('status', CmsStatus::Active)
            ->orderBy('display_order')
            ->get();
    }
}
