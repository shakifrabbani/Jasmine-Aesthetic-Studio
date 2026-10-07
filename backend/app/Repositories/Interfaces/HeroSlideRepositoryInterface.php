<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\HeroSlide;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

interface HeroSlideRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid, bool $withTrashed = false): ?HeroSlide;

    public function updateByUuid(string $uuid, array $attributes): HeroSlide;

    public function deleteByUuid(string $uuid): bool;

    public function restoreByUuid(string $uuid): bool;

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator;

    public function nextDisplayOrder(): int;

    /** @param string[] $orderedUuids */
    public function reorder(array $orderedUuids): void;

    /** Active slides in display order — for the public API. */
    public function activeOrdered(): \Illuminate\Database\Eloquent\Collection;
}
