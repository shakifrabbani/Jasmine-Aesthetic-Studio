<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\Offer;
use App\Repositories\Interfaces\OfferRepositoryInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;

class OfferRepository extends BaseRepository implements OfferRepositoryInterface
{
    protected array $searchable = ['name', 'slug', 'coupon_code'];

    protected array $filterable = ['status', 'discount_type', 'is_featured'];

    protected array $sortable = ['name', 'starts_at', 'ends_at', 'display_order', 'created_at'];

    public function __construct(Offer $model)
    {
        parent::__construct($model);
    }

    public function paginate(int $perPage = 15, array $columns = ['*']): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery())
            ->with('services:id,uuid,name')
            ->paginate($perPage, $columns)
            ->withQueryString();
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?Offer
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var Offer|null */
        return $query->with('services:id,uuid,name')->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): Offer
    {
        $offer = $this->findByUuid($uuid);

        if (! $offer) {
            throw (new ModelNotFoundException)->setModel(Offer::class, [$uuid]);
        }

        $offer->update($attributes);

        return $offer->fresh(['services']) ?? $offer;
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
            ->with('services:id,uuid,name')
            ->paginate($perPage)
            ->withQueryString();
    }

    public function slugExists(string $slug, ?string $exceptUuid = null): bool
    {
        return $this->model->newQuery()
            ->withTrashed()
            ->where('slug', $slug)
            ->when($exceptUuid, fn ($query) => $query->where('uuid', '!=', $exceptUuid))
            ->exists();
    }

    public function incrementUsage(int $offerId): void
    {
        $this->model->newQuery()->whereKey($offerId)->increment('usage_count');
    }
}
