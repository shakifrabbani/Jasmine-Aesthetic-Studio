<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\Customer;
use App\Repositories\Interfaces\CustomerRepositoryInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;

class CustomerRepository extends BaseRepository implements CustomerRepositoryInterface
{
    protected array $searchable = ['name', 'phone', 'email'];

    protected array $filterable = ['membership_tier'];

    protected array $sortable = ['name', 'reward_points', 'created_at'];

    public function __construct(Customer $model)
    {
        parent::__construct($model);
    }

    /** Overridden so the list view gets the same bookings_count/total_spent every other read here does. */
    public function paginate(int $perPage = 15, array $columns = ['*']): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery())
            ->withCount('bookings')
            ->withSum(['bookings as total_spent' => fn ($q) => $q->where('status', 'completed')], 'price')
            ->paginate($perPage, $columns)
            ->withQueryString();
    }

    public function findByUuid(string $uuid): ?Customer
    {
        /** @var Customer|null */
        return $this->model->newQuery()
            ->withCount('bookings')
            ->withSum(['bookings as total_spent' => fn ($q) => $q->where('status', 'completed')], 'price')
            ->where('uuid', $uuid)
            ->first();
    }

    public function findByPhone(string $phone): ?Customer
    {
        /** @var Customer|null */
        return $this->model->newQuery()->where('phone', $phone)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): Customer
    {
        $customer = $this->model->newQuery()->where('uuid', $uuid)->first()
            ?? throw (new ModelNotFoundException)->setModel(Customer::class, [$uuid]);

        $customer->update($attributes);

        return $this->findByUuid($uuid) ?? $customer;
    }

    public function deleteByUuid(string $uuid): bool
    {
        return (bool) $this->model->newQuery()->where('uuid', $uuid)->first()?->delete();
    }

    public function allMatching(): Collection
    {
        return $this->applyQuery($this->model->newQuery())
            ->withCount('bookings')
            ->withSum(['bookings as total_spent' => fn ($q) => $q->where('status', 'completed')], 'price')
            ->get();
    }
}
