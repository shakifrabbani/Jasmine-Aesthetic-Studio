<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\FooterLink;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

interface FooterLinkServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function trashed(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): FooterLink;

    public function create(array $data, ?User $actor): FooterLink;

    public function update(string $uuid, array $data, ?User $actor): FooterLink;

    public function delete(string $uuid, ?User $actor): void;

    public function restore(string $uuid, ?User $actor): FooterLink;

    /** @param  string[]  $orderedUuids */
    public function reorder(array $orderedUuids, ?User $actor): void;

    /** All links in a group, in display order — for the public API. */
    public function orderedByGroup(string $group): Collection;
}
