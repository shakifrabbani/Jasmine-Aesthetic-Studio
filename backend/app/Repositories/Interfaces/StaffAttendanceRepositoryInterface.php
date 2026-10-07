<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\StaffAttendance;
use Illuminate\Database\Eloquent\Collection;

interface StaffAttendanceRepositoryInterface extends BaseRepositoryInterface
{
    /** @return Collection<int, StaffAttendance> */
    public function forStaff(int $staffId, int $limit = 31): Collection;

    /** Upserts by (staff_id, date) — marking the same day twice corrects it rather than erroring. */
    public function markAttendance(array $attributes): StaffAttendance;
}
