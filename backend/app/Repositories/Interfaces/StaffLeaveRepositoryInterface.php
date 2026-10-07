<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\StaffLeave;
use Illuminate\Database\Eloquent\Collection;

interface StaffLeaveRepositoryInterface extends BaseRepositoryInterface
{
    /** @return Collection<int, StaffLeave> */
    public function forStaff(int $staffId): Collection;

    public function findByUuid(string $uuid): ?StaffLeave;

    public function updateByUuid(string $uuid, array $attributes): StaffLeave;
}
