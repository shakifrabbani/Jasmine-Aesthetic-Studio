<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\Review;
use App\Models\Service;
use App\Repositories\Interfaces\ReviewRepositoryInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;

class ReviewRepository extends BaseRepository implements ReviewRepositoryInterface
{
    protected array $filterable = ['status', 'rating'];

    protected array $sortable = ['rating', 'created_at'];

    public function __construct(Review $model)
    {
        parent::__construct($model);
    }

    public function paginate(int $perPage = 15, array $columns = ['*']): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery())
            ->with(['customer:id,uuid,name,phone,email', 'booking:id,uuid,reference,service_id', 'booking.service:id,uuid,name'])
            ->paginate($perPage, $columns)
            ->withQueryString();
    }

    public function forCustomer(int $customerId): Collection
    {
        return $this->model->newQuery()
            ->with('booking:id,uuid,reference,scheduled_at')
            ->where('customer_id', $customerId)
            ->latest()
            ->get();
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?Review
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var Review|null */
        return $query
            ->with(['customer:id,uuid,name,phone,email', 'booking:id,uuid,reference,service_id', 'booking.service:id,uuid,name'])
            ->where('uuid', $uuid)
            ->first();
    }

    public function updateByUuid(string $uuid, array $attributes): Review
    {
        $review = $this->model->newQuery()->where('uuid', $uuid)->first()
            ?? throw (new ModelNotFoundException)->setModel(Review::class, [$uuid]);

        $review->update($attributes);

        return $this->findByUuid($uuid) ?? $review;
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
        return $this->applyQuery($this->model->newQuery()->onlyTrashed())
            ->with(['customer:id,uuid,name,phone,email', 'booking:id,uuid,reference,service_id', 'booking.service:id,uuid,name'])
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * Extends the base column-equality filtering with two things it can't
     * express: a relation-based filter (service, reached through the
     * booking) and a date range (created_at between date_from/date_to).
     */
    protected function applyFilters(Builder $query): Builder
    {
        $query = parent::applyFilters($query);

        $filters = request()->query('filter');
        $serviceUuid = is_array($filters) ? ($filters['service'] ?? null) : null;

        if ($serviceUuid) {
            $serviceId = Service::query()->where('uuid', $serviceUuid)->value('id');
            $query->whereHas('booking', fn (Builder $q) => $q->where('service_id', $serviceId));
        }

        if ($dateFrom = request()->query('date_from')) {
            $query->whereDate('created_at', '>=', $dateFrom);
        }

        if ($dateTo = request()->query('date_to')) {
            $query->whereDate('created_at', '<=', $dateTo);
        }

        return $query;
    }
}
