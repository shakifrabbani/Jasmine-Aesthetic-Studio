<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\Product;
use Illuminate\Database\Eloquent\Collection;

interface ProductRepositoryInterface extends BaseRepositoryInterface
{
    /** In the request's branch only (the branch scope), unless $withTrashed asks for deleted ones too. */
    public function findByUuid(string $uuid, bool $withTrashed = false): ?Product;

    public function updateByUuid(string $uuid, array $attributes): Product;

    public function deleteByUuid(string $uuid): bool;

    /** Whether another product at this branch already has $sku (deleted ones don't count). */
    public function skuTaken(int $branchId, string $sku, ?int $exceptId = null): bool;

    /** What the till can sell: this branch's active products, by name. @return Collection<int, Product> */
    public function forSale(): Collection;
}
