<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\Offer;
use Illuminate\Pagination\LengthAwarePaginator;

interface OfferRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid, bool $withTrashed = false): ?Offer;

    public function updateByUuid(string $uuid, array $attributes): Offer;

    public function deleteByUuid(string $uuid): bool;

    public function restoreByUuid(string $uuid): bool;

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator;

    public function slugExists(string $slug, ?string $exceptUuid = null): bool;

    public function incrementUsage(int $offerId): void;
}
