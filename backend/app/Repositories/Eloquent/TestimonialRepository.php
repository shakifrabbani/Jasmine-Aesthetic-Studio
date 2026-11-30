<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\Testimonial;
use App\Repositories\Interfaces\TestimonialRepositoryInterface;
use App\Support\Like;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class TestimonialRepository extends BaseRepository implements TestimonialRepositoryInterface
{
    /**
     * Deliberately unused — applySearch() below matches the related
     * customer's name/phone too. Module 8's booking search shipped with the
     * same gap (only its own columns matched) and had to be patched after
     * the fact; building it correctly here the first time.
     */
    protected array $searchable = ['content'];

    protected array $filterable = ['status', 'is_featured', 'is_published', 'rating'];

    protected array $sortable = ['rating', 'display_order', 'created_at'];

    // Curated marketing order by default, same reasoning as PricingPlan.
    protected string $defaultSortColumn = 'display_order';

    protected string $defaultSortDirection = 'asc';

    public function __construct(Testimonial $model)
    {
        parent::__construct($model);
    }

    public function paginate(int $perPage = 15, array $columns = ['*']): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery())
            ->with('customer:id,uuid,name,phone,email')
            ->paginate($perPage, $columns)
            ->withQueryString();
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?Testimonial
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var Testimonial|null */
        return $query->with('customer:id,uuid,name,phone,email')->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): Testimonial
    {
        $testimonial = $this->model->newQuery()->where('uuid', $uuid)->first()
            ?? throw (new ModelNotFoundException)->setModel(Testimonial::class, [$uuid]);

        $testimonial->update($attributes);

        return $this->findByUuid($uuid) ?? $testimonial;
    }

    public function deleteByUuid(string $uuid): bool
    {
        return (bool) $this->model->newQuery()->where('uuid', $uuid)->first()?->delete();
    }

    public function restoreByUuid(string $uuid): bool
    {
        return (bool) $this->findByUuid($uuid, withTrashed: true)?->restore();
    }

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery()->onlyTrashed())
            ->with('customer:id,uuid,name,phone,email')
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

    protected function applySearch(Builder $query): Builder
    {
        $term = Like::term(request()->query('search'));

        if ($term === '') {
            return $query;
        }

        return $query->where(function (Builder $inner) use ($term): void {
            $inner->where('content', 'like', Like::contains($term))
                ->orWhereHas('customer', fn (Builder $q) => $q->where('name', 'like', Like::contains($term))
                    ->orWhere('phone', 'like', Like::contains($term)));
        });
    }
}
