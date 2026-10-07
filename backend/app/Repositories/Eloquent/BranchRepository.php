<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Enums\UserRole;
use App\Models\Booking;
use App\Models\Branch;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\Scopes\BranchScope;
use App\Models\Staff;
use App\Repositories\Interfaces\BranchRepositoryInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * Branch-management queries deliberately ignore BranchScope on the
 * branch-owned relations they count: the Super Admin may have one branch
 * focused in the switcher while looking at the Branches page, and every
 * branch's staff/admin counts must still be its own — not zero because
 * they fall outside the focused branch.
 */
class BranchRepository extends BaseRepository implements BranchRepositoryInterface
{
    protected array $searchable = ['name', 'code', 'city', 'phone'];

    protected array $filterable = ['status', 'city'];

    protected array $sortable = ['name', 'code', 'city', 'display_order', 'created_at'];

    protected string $defaultSortColumn = 'display_order';

    protected string $defaultSortDirection = 'asc';

    public function __construct(Branch $model)
    {
        parent::__construct($model);
    }

    public function paginate(int $perPage = 15, array $columns = ['*']): LengthAwarePaginator
    {
        return $this->applyQuery($this->withCounts($this->model->newQuery()))
            ->orderBy('name')
            ->paginate($perPage, $columns)
            ->withQueryString();
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?Branch
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var Branch|null */
        return $this->withCounts($query)->where('uuid', $uuid)->first();
    }

    public function options(bool $activeOnly = false): Collection
    {
        /** @var Collection<int, Branch> */
        return $this->model->newQuery()
            ->when($activeOnly, fn (Builder $query) => $query->active())
            ->ordered()
            ->get();
    }

    public function codeExists(string $code): bool
    {
        // Including soft-deleted branches: a code prefixes invoice numbers
        // forever, so a retired branch's code must never be handed out again.
        return $this->model->newQuery()->withTrashed()->where('code', $code)->exists();
    }

    public function slugExists(string $slug, ?int $ignoreId = null): bool
    {
        return $this->model->newQuery()->withTrashed()
            ->where('slug', $slug)
            ->when($ignoreId, fn (Builder $query) => $query->whereKeyNot($ignoreId))
            ->exists();
    }

    public function hasHistory(int $branchId): bool
    {
        foreach ([Staff::class, Booking::class, Invoice::class, Expense::class] as $model) {
            if ($model::withoutGlobalScope(BranchScope::class)->withTrashed()->where('branch_id', $branchId)->exists()) {
                return true;
            }
        }

        return false;
    }

    private function withCounts(Builder $query): Builder
    {
        return $query->withCount([
            'staff' => fn (Builder $q) => $q->withoutGlobalScope(BranchScope::class),
            'admins',
            'admins as active_admins_count' => fn (Builder $q) => $q->where('is_active', true)->where('role', UserRole::BranchAdmin->value),
        ]);
    }
}
