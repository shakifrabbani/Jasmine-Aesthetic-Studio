<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Enums\UserRole;
use App\Models\Branch;
use App\Models\User;
use App\Repositories\Interfaces\UserRepositoryInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;

class UserRepository extends BaseRepository implements UserRepositoryInterface
{
    protected array $searchable = ['name', 'email', 'phone'];

    protected array $filterable = ['email', 'role', 'is_active'];

    protected array $sortable = ['name', 'email', 'created_at', 'last_login_at'];

    public function __construct(User $model)
    {
        parent::__construct($model);
    }

    public function paginate(int $perPage = 15, array $columns = ['*']): LengthAwarePaginator
    {
        // Clinic accounts are listed and managed in the skin clinic.
        return $this->applyQuery($this->model->newQuery()->with('branch')->whereIn('role', UserRole::values()))
            ->paginate($perPage, $columns)
            ->withQueryString();
    }

    public function paginateWithin(int $perPage, ?int $branchId, array $roles): LengthAwarePaginator
    {
        $query = $this->model->newQuery()
            ->with('branch')
            ->where('branch_id', $branchId)
            ->whereIn('role', array_map(fn (UserRole $role) => $role->value, $roles));

        return $this->applyQuery($query)->paginate($perPage)->withQueryString();
    }

    public function findByEmail(string $email): ?User
    {
        /** @var User|null */
        return $this->model->newQuery()->where('email', $email)->first();
    }

    public function findByUuid(string $uuid): ?User
    {
        /** @var User|null */
        return $this->model->newQuery()->with('branch')->where('uuid', $uuid)->first();
    }

    public function countActiveSuperAdmins(?int $excludingId = null): int
    {
        return $this->model->newQuery()
            ->where('role', UserRole::SuperAdmin->value)
            ->where('is_active', true)
            ->when($excludingId, fn (Builder $query) => $query->whereKeyNot($excludingId))
            ->count();
    }

    /**
     * Adds ?filter[branch]=<uuid>, and lets ?filter[role] take a comma list
     * (e.g. "super_admin,branch_admin" — every admin account, no POS logins).
     */
    protected function applyFilters(Builder $query): Builder
    {
        $filters = request()->query('filter');
        $roles = is_array($filters) && is_string($filters['role'] ?? null) && str_contains($filters['role'], ',')
            ? array_values(array_intersect(explode(',', $filters['role']), UserRole::values()))
            : null;

        $filterable = $this->filterable;
        if ($roles !== null) {
            // A list is handled here; keep the base equality filter off role.
            $this->filterable = array_values(array_diff($filterable, ['role']));
            $query->whereIn('role', $roles);
        }

        $query = parent::applyFilters($query);
        $this->filterable = $filterable;
        $branchUuid = is_array($filters) ? ($filters['branch'] ?? null) : null;

        if ($branchUuid) {
            $query->where('branch_id', Branch::withTrashed()->where('uuid', $branchUuid)->value('id'));
        }

        return $query;
    }
}
