<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Repositories\Interfaces\BaseRepositoryInterface;
use App\Support\Like;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * Generic Eloquent CRUD + search/filter/sort, shared by every domain
 * repository. A concrete repository only needs to set $searchable,
 * $filterable, and $sortable (each a whitelist — request input never
 * reaches raw SQL column names) and, if it needs custom relations or
 * scopes, override paginate()/applyQuery() and call parent::.
 *
 * restore()/forceDelete() assume the model uses SoftDeletes; only call
 * them from a repository whose model actually does.
 */
abstract class BaseRepository implements BaseRepositoryInterface
{
    /** Columns matched with a LIKE search against ?search=. */
    protected array $searchable = [];

    /** Columns that may be equality-filtered via ?filter[column]=value. */
    protected array $filterable = [];

    /** Columns that may be sorted against via ?sort_by=. */
    protected array $sortable = [];

    protected string $defaultSortColumn = 'created_at';

    protected string $defaultSortDirection = 'desc';

    public function __construct(protected Model $model) {}

    public function all(array $columns = ['*']): Collection
    {
        return $this->model->newQuery()->get($columns);
    }

    public function paginate(int $perPage = 15, array $columns = ['*']): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery())
            ->paginate($perPage, $columns)
            ->withQueryString();
    }

    public function find(int|string $id, array $columns = ['*']): ?Model
    {
        return $this->model->newQuery()->find($id, $columns);
    }

    public function findOrFail(int|string $id, array $columns = ['*']): Model
    {
        return $this->model->newQuery()->findOrFail($id, $columns);
    }

    public function create(array $attributes): Model
    {
        // fresh() re-reads the row rather than trusting the in-memory model:
        // any column not explicitly in $attributes but backed by a SQL
        // DEFAULT (e.g. a boolean flag left off a create request) is applied
        // by MySQL on insert, but Eloquent never pulls that value back onto
        // the instance it hands back from create() — without this, callers
        // see null there instead of the column's actual default.
        $record = $this->model->newQuery()->create($attributes);

        return $record->fresh() ?? $record;
    }

    public function update(int|string $id, array $attributes): Model
    {
        $record = $this->findOrFail($id);
        $record->update($attributes);

        return $record->fresh() ?? $record;
    }

    public function delete(int|string $id): bool
    {
        return (bool) $this->findOrFail($id)->delete();
    }

    public function restore(int|string $id): bool
    {
        /** @var Model&SoftDeletes $record */
        $record = $this->model->newQuery()->withTrashed()->findOrFail($id);

        return $record->restore();
    }

    public function forceDelete(int|string $id): bool
    {
        /** @var Model&SoftDeletes $record */
        $record = $this->model->newQuery()->withTrashed()->findOrFail($id);

        return (bool) $record->forceDelete();
    }

    protected function applyQuery(Builder $query): Builder
    {
        $query = $this->applySearch($query);
        $query = $this->applyFilters($query);

        return $this->applySort($query);
    }

    protected function applySearch(Builder $query): Builder
    {
        $term = Like::term(request()->query('search'));

        if ($term === '' || $this->searchable === []) {
            return $query;
        }

        return $query->where(function (Builder $inner) use ($term): void {
            foreach ($this->searchable as $column) {
                $inner->orWhere($column, 'like', Like::contains($term));
            }
        });
    }

    protected function applyFilters(Builder $query): Builder
    {
        $filters = request()->query('filter');

        if (! is_array($filters)) {
            return $query;
        }

        foreach ($filters as $column => $value) {
            if (in_array($column, $this->filterable, true) && $value !== null && $value !== '') {
                $query->where($column, $value);
            }
        }

        return $query;
    }

    protected function applySort(Builder $query): Builder
    {
        $sortBy = (string) request()->query('sort_by', $this->defaultSortColumn);
        $sortDir = strtolower((string) request()->query('sort_dir', $this->defaultSortDirection));
        $sortDir = in_array($sortDir, ['asc', 'desc'], true) ? $sortDir : 'asc';

        if (! in_array($sortBy, $this->sortable, true)) {
            $sortBy = $this->defaultSortColumn;
        }

        return $query->orderBy($sortBy, $sortDir);
    }
}
