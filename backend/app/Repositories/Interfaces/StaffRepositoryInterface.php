<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\Staff;
use Illuminate\Database\Eloquent\Collection;

interface StaffRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid): ?Staff;

    public function updateByUuid(string $uuid, array $attributes): Staff;

    public function deleteByUuid(string $uuid): bool;

    public function syncServices(int $staffId, array $serviceIds): void;

    /** @return Collection<int, \App\Models\StaffWorkingHour> */
    public function replaceWorkingHours(int $staffId, array $rows): Collection;
}
