<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\Booking;
use App\Repositories\Interfaces\BookingRepositoryInterface;
use App\Support\Like;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;

class BookingRepository extends BaseRepository implements BookingRepositoryInterface
{
    /**
     * Deliberately unused — applySearch() is overridden below instead, since
     * a receptionist searching "find John's appointment" needs the related
     * customer's name/phone matched too, not just the booking reference.
     * BaseRepository's version only matches columns on `bookings` itself.
     */
    protected array $searchable = ['reference'];

    protected array $filterable = ['status', 'payment_status', 'staff_id', 'customer_id', 'service_id'];

    protected array $sortable = ['scheduled_at', 'price', 'created_at'];

    protected string $defaultSortColumn = 'scheduled_at';

    public function __construct(Booking $model)
    {
        parent::__construct($model);
    }

    public function paginate(int $perPage = 15, array $columns = ['*']): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery())
            ->with(['branch', 'bill:id,invoice_number', 'customer:id,uuid,name,phone,email', 'staff:id,uuid,name', 'service:id,uuid,name,duration_minutes'])
            ->paginate($perPage, $columns)
            ->withQueryString();
    }

    public function findByUuid(string $uuid): ?Booking
    {
        /**
         * `service`'s column list includes `status` even though no Resource
         * surfaces it — AppointmentService::reschedule()/assignStaff() reuse
         * this eager-loaded relation for the availability re-check, and a
         * trimmed select here would silently null it out for that check.
         * `staff.branch_id` likewise feeds AppointmentService's
         * same-branch check when an edit keeps the existing staff member.
         *
         * @var Booking|null
         */
        return $this->model->newQuery()
            ->with(['branch', 'bill:id,invoice_number', 'customer:id,uuid,name,phone,email', 'staff:id,uuid,name,branch_id', 'service:id,uuid,name,duration_minutes,price,status'])
            ->where('uuid', $uuid)
            ->first();
    }

    public function updateByUuid(string $uuid, array $attributes): Booking
    {
        $booking = $this->model->newQuery()->where('uuid', $uuid)->first()
            ?? throw (new ModelNotFoundException)->setModel(Booking::class, [$uuid]);

        $booking->update($attributes);

        return $this->findByUuid($uuid) ?? $booking;
    }

    protected function applySearch(Builder $query): Builder
    {
        $term = Like::term(request()->query('search'));

        if ($term === '') {
            return $query;
        }

        return $query->where(function (Builder $inner) use ($term): void {
            $inner->where('reference', 'like', Like::contains($term))
                ->orWhereHas('customer', fn (Builder $q) => $q->where('name', 'like', Like::contains($term))
                    ->orWhere('phone', 'like', Like::contains($term)))
                ->orWhereHas('service', fn (Builder $q) => $q->where('name', 'like', Like::contains($term)));
        });
    }

    /**
     * Adds ?date_from= / ?date_to= (on scheduled_at) on top of the base
     * column filters — the POS's "today's appointments" list, and any
     * date-bounded view in the admin panel.
     */
    protected function applyFilters(Builder $query): Builder
    {
        $query = parent::applyFilters($query);

        $statuses = match (request()->query('status_group')) {
            'pending_group' => ['pending', 'approved'],
            'cancelled_group' => ['cancelled', 'rejected', 'no_show'],
            default => [],
        };
        if ($statuses !== []) {
            $query->whereIn('status', $statuses);
        }

        if ($dateFrom = request()->query('date_from')) {
            $query->whereDate('scheduled_at', '>=', $dateFrom);
        }

        if ($dateTo = request()->query('date_to')) {
            $query->whereDate('scheduled_at', '<=', $dateTo);
        }

        return $query;
    }

    public function deleteByUuid(string $uuid): bool
    {
        return (bool) $this->model->newQuery()->where('uuid', $uuid)->first()?->delete();
    }

    public function forCustomer(int $customerId): Collection
    {
        return $this->model->newQuery()
            ->with(['branch', 'bill:id,invoice_number', 'staff:id,uuid,name', 'service:id,uuid,name'])
            ->where('customer_id', $customerId)
            ->latest('scheduled_at')
            ->get();
    }

    public function forMonth(int $year, int $month): Collection
    {
        $start = Carbon::create($year, $month, 1)->startOfMonth();

        return $this->model->newQuery()
            ->with(['branch', 'bill:id,invoice_number', 'customer:id,uuid,name,phone', 'staff:id,uuid,name', 'service:id,uuid,name'])
            ->whereBetween('scheduled_at', [$start, $start->copy()->endOfMonth()])
            ->orderBy('scheduled_at')
            ->get();
    }
}
