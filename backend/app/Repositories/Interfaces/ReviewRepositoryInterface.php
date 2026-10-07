<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\Review;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

interface ReviewRepositoryInterface extends BaseRepositoryInterface
{
    /** @return Collection<int, Review> */
    public function forCustomer(int $customerId): Collection;

    public function findByUuid(string $uuid, bool $withTrashed = false): ?Review;

    public function updateByUuid(string $uuid, array $attributes): Review;

    public function deleteByUuid(string $uuid): bool;

    public function restoreByUuid(string $uuid): bool;

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator;
}
