<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\Testimonial;
use Illuminate\Pagination\LengthAwarePaginator;

interface TestimonialRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid, bool $withTrashed = false): ?Testimonial;

    public function updateByUuid(string $uuid, array $attributes): Testimonial;

    public function deleteByUuid(string $uuid): bool;

    public function restoreByUuid(string $uuid): bool;

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator;

    public function nextDisplayOrder(): int;

    /** @param  string[]  $orderedUuids */
    public function reorder(array $orderedUuids): void;
}
