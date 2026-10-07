<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\FooterLink;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

interface FooterLinkRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid, bool $withTrashed = false): ?FooterLink;

    public function updateByUuid(string $uuid, array $attributes): FooterLink;

    public function deleteByUuid(string $uuid): bool;

    public function restoreByUuid(string $uuid): bool;

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator;

    /** Scoped per group — Quick Links and Services Links order independently. */
    public function nextDisplayOrder(string $group): int;

    /** @param  string[]  $orderedUuids */
    public function reorder(array $orderedUuids): void;

    /** All links in a group, in display order — footer links have no status, only present/absent. */
    public function orderedByGroup(string $group): Collection;
}
