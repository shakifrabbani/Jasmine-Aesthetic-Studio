<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\FooterLink;
use App\Repositories\Interfaces\FooterLinkRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class FooterLinkRepository extends BaseRepository implements FooterLinkRepositoryInterface
{
    protected array $searchable = ['label', 'url'];

    protected array $filterable = ['group'];

    protected array $sortable = ['label', 'display_order', 'created_at'];

    protected string $defaultSortColumn = 'display_order';

    protected string $defaultSortDirection = 'asc';

    public function __construct(FooterLink $model)
    {
        parent::__construct($model);
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?FooterLink
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var FooterLink|null */
        return $query->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): FooterLink
    {
        $link = $this->findByUuid($uuid);

        if (! $link) {
            throw (new ModelNotFoundException)->setModel(FooterLink::class, [$uuid]);
        }

        $link->update($attributes);

        return $link->fresh() ?? $link;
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

    public function orderedByGroup(string $group): Collection
    {
        return $this->model->newQuery()
            ->where('group', $group)
            ->orderBy('display_order')
            ->get();
    }
}
