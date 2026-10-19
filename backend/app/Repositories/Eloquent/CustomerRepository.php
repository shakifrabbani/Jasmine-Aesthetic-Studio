<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Enums\CustomerStatus;
use App\Enums\MembershipTier;
use App\Models\Customer;
use App\Repositories\Interfaces\CustomerRepositoryInterface;
use App\Support\Phone;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class CustomerRepository extends BaseRepository implements CustomerRepositoryInterface
{
    // phone_normalized: the till searches by the number's digits, which
    // must find "0300-1234567" as well as "03001234567".
    protected array $searchable = ['name', 'phone', 'phone_normalized', 'email'];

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
        $key = Phone::normalize($phone);

        /** @var Customer|null */
        return $key === null ? null : $this->model->newQuery()->where('phone_normalized', $key)->first();
    }

    public function findOrCreateByPhone(string $name, string $phone, ?string $email = null): Customer
    {
        if ($existing = $this->findByPhone($phone)) {
            return $existing;
        }

        // An email already on someone else's record would fail its unique
        // index and take the whole sale/booking down with it — the phone is
        // the identity here, the email only optional contact detail.
        $email = $email !== null && $this->model->newQuery()->withTrashed()->where('email', $email)->exists() ? null : $email;

        try {
            // Its own savepoint: a clash rolls back only this insert, not the
            // caller's transaction (the sale being rung up).
            return DB::transaction(fn (): Customer => $this->model->newQuery()->create([
                'name' => $name,
                'phone' => trim($phone),
                'email' => $email,
                'status' => CustomerStatus::Active->value,
                'membership_tier' => MembershipTier::None->value,
            ])->fresh());
        } catch (UniqueConstraintViolationException) {
            // Another till created this client a moment ago. A locking read
            // sees their committed row even inside a transaction whose
            // snapshot predates it (MySQL REPEATABLE READ).
            /** @var Customer */
            return $this->model->newQuery()->where('phone_normalized', Phone::normalize($phone))->sharedLock()->firstOrFail();
        }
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
