<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\PricingPlan;
use App\Models\User;
use Illuminate\Pagination\LengthAwarePaginator;

interface PricingPlanServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function trashed(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): PricingPlan;

    public function create(array $data, ?User $actor): PricingPlan;

    public function update(string $uuid, array $data, ?User $actor): PricingPlan;

    public function delete(string $uuid, ?User $actor): void;

    public function restore(string $uuid, ?User $actor): PricingPlan;

    public function duplicate(string $uuid, ?User $actor): PricingPlan;

    /** @param  string[]  $orderedUuids */
    public function reorder(array $orderedUuids, ?User $actor): void;

    /**
     * @param  string[]  $uuids
     * @return int number of plans deleted
     */
    public function bulkDelete(array $uuids, ?User $actor): int;

    /**
     * @param  string[]  $uuids
     * @return int number of plans updated
     */
    public function bulkUpdateStatus(array $uuids, string $status, ?User $actor): int;
}
