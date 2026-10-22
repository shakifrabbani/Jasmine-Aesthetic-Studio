<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\Product;
use App\Repositories\Interfaces\ProductRepositoryInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;

class ProductRepository extends BaseRepository implements ProductRepositoryInterface
{
    protected array $searchable = ['name', 'sku'];

    protected array $filterable = ['is_active', 'track_stock'];

    protected array $sortable = ['name', 'price', 'stock_quantity', 'created_at'];

    protected string $defaultSortColumn = 'name';

    protected string $defaultSortDirection = 'asc';

    public function __construct(Product $model)
    {
        parent::__construct($model);
    }

    /** `filter[stock]=low` (running out) or `out` (none left), on top of the plain column filters. */
    protected function applyFilters(Builder $query): Builder
    {
        $query = parent::applyFilters($query);

        $stock = request()->query('filter')['stock'] ?? null;
        $threshold = 'COALESCE(low_stock_threshold, '.Product::DEFAULT_LOW_STOCK.')';

        return match ($stock) {
            'out' => $query->where('track_stock', true)->where('stock_quantity', '<=', 0),
            'low' => $query->where('track_stock', true)->where('stock_quantity', '>', 0)->whereRaw("stock_quantity <= {$threshold}"),
            default => $query,
        };
    }

    public function paginate(int $perPage = 15, array $columns = ['*']): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery()->with('branch'))
            ->paginate($perPage, $columns)
            ->withQueryString();
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?Product
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var Product|null */
        return $query->with('branch')->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): Product
    {
        $product = $this->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Product::class, [$uuid]);

        $product->update($attributes);

        return $product->fresh('branch') ?? $product;
    }

    public function deleteByUuid(string $uuid): bool
    {
        return (bool) $this->findByUuid($uuid)?->delete();
    }

    public function skuTaken(int $branchId, string $sku, ?int $exceptId = null): bool
    {
        return $this->model->newQuery()->withoutGlobalScopes()
            ->where('branch_id', $branchId)
            ->where('sku', $sku)
            ->whereNull('deleted_at')
            ->when($exceptId, fn (Builder $query) => $query->whereKeyNot($exceptId))
            ->exists();
    }

    public function forSale(): Collection
    {
        return $this->model->newQuery()->where('is_active', true)->orderBy('name')->get();
    }
}
