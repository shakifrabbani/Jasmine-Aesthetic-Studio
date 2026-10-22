<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Enums\StockMovementType;
use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;

interface ProductServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): Product;

    public function create(array $data, ?UploadedFile $image, ?User $actor): Product;

    public function update(string $uuid, array $data, ?UploadedFile $image, ?User $actor): Product;

    public function delete(string $uuid, ?User $actor): void;

    /** Puts units on the shelf (restock) or corrects the count (adjustment); `$change` is signed. */
    public function adjustStock(string $uuid, int $change, StockMovementType $type, ?string $note, ?User $actor): Product;

    /** @return Collection<int, Product> This branch's active products — what the till sells. */
    public function forSale(): Collection;
}
