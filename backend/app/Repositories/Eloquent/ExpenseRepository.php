<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\Expense;
use App\Repositories\Interfaces\ExpenseRepositoryInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;

class ExpenseRepository extends BaseRepository implements ExpenseRepositoryInterface
{
    protected array $searchable = ['title', 'description'];

    protected array $filterable = ['category', 'payment_method'];

    protected array $sortable = ['date', 'amount', 'created_at'];

    protected string $defaultSortColumn = 'date';

    public function __construct(Expense $model)
    {
        parent::__construct($model);
    }

    public function paginate(int $perPage = 15, array $columns = ['*']): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery()->with(['branch', 'createdBy:id,name']))
            ->paginate($perPage, $columns)
            ->withQueryString();
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?Expense
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var Expense|null */
        return $query->with(['branch', 'createdBy:id,name'])->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): Expense
    {
        $expense = $this->model->newQuery()->where('uuid', $uuid)->first()
            ?? throw (new ModelNotFoundException)->setModel(Expense::class, [$uuid]);

        $expense->update($attributes);

        return $this->findByUuid($uuid) ?? $expense;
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
        return $this->applyQuery($this->model->newQuery()->onlyTrashed()->with('branch'))
            ->paginate($perPage)
            ->withQueryString();
    }

    public function totalMatching(): float
    {
        return (float) $this->applyQuery($this->model->newQuery())->sum('amount');
    }

    protected function applyFilters(Builder $query): Builder
    {
        $query = parent::applyFilters($query);

        if ($dateFrom = request()->query('date_from')) {
            $query->whereDate('date', '>=', $dateFrom);
        }

        if ($dateTo = request()->query('date_to')) {
            $query->whereDate('date', '<=', $dateTo);
        }

        return $query;
    }
}
