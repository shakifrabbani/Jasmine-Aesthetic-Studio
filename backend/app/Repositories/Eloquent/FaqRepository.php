<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\Faq;
use App\Repositories\Interfaces\FaqRepositoryInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class FaqRepository extends BaseRepository implements FaqRepositoryInterface
{
    protected array $searchable = ['question', 'answer', 'category'];

    protected array $filterable = ['status', 'category', 'is_featured'];

    protected array $sortable = ['question', 'display_order', 'created_at'];

    protected string $defaultSortColumn = 'display_order';

    protected string $defaultSortDirection = 'asc';

    public function __construct(Faq $model)
    {
        parent::__construct($model);
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?Faq
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var Faq|null */
        return $query->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): Faq
    {
        $faq = $this->findByUuid($uuid);

        if (! $faq) {
            throw (new ModelNotFoundException)->setModel(Faq::class, [$uuid]);
        }

        $faq->update($attributes);

        return $faq->fresh() ?? $faq;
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
}
