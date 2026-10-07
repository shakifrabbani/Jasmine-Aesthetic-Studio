<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\PricingPlan;
use App\Repositories\Interfaces\PricingPlanRepositoryInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class PricingPlanRepository extends BaseRepository implements PricingPlanRepositoryInterface
{
    protected array $searchable = ['name', 'slug'];

    protected array $filterable = ['status', 'billing_period', 'is_featured', 'is_popular'];

    protected array $sortable = ['name', 'price', 'display_order', 'created_at'];

    // Plans display in a curated, admin-controlled order by default, not
    // creation order — matches how they're actually rendered on the public
    // pricing page.
    protected string $defaultSortColumn = 'display_order';

    protected string $defaultSortDirection = 'asc';

    public function __construct(PricingPlan $model)
    {
        parent::__construct($model);
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?PricingPlan
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var PricingPlan|null */
        return $query->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): PricingPlan
    {
        $plan = $this->findByUuid($uuid);

        if (! $plan) {
            throw (new ModelNotFoundException)->setModel(PricingPlan::class, [$uuid]);
        }

        $plan->update($attributes);

        return $plan->fresh() ?? $plan;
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

    public function bulkDeleteByUuids(array $uuids): int
    {
        return $this->model->newQuery()->whereIn('uuid', $uuids)->delete();
    }

    public function bulkUpdateStatusByUuids(array $uuids, string $status): int
    {
        return $this->model->newQuery()->whereIn('uuid', $uuids)->update(['status' => $status]);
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
