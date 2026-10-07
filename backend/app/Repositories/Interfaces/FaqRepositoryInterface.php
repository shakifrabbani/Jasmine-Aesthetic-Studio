<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\Faq;
use Illuminate\Pagination\LengthAwarePaginator;

interface FaqRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid, bool $withTrashed = false): ?Faq;

    public function updateByUuid(string $uuid, array $attributes): Faq;

    public function deleteByUuid(string $uuid): bool;

    public function restoreByUuid(string $uuid): bool;

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator;

    public function nextDisplayOrder(): int;

    /** @param  string[]  $orderedUuids */
    public function reorder(array $orderedUuids): void;
}
