<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\FeatureItem;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

interface FeatureItemServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function trashed(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): FeatureItem;

    public function create(array $data, ?User $actor): FeatureItem;

    public function update(string $uuid, array $data, ?User $actor): FeatureItem;

    public function updateStatus(string $uuid, string $status, ?User $actor): FeatureItem;

    public function delete(string $uuid, ?User $actor): void;

    public function restore(string $uuid, ?User $actor): FeatureItem;

    /** @param  string[]  $orderedUuids */
    public function reorder(array $orderedUuids, ?User $actor): void;

    /** Active items in a group, in display order — for the public API. */
    public function activeOrderedByGroup(string $group): Collection;
}
