<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\StaffAttendance;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;

interface StaffAttendanceServiceInterface
{
    /** @return Collection<int, StaffAttendance> */
    public function listForStaff(string $staffUuid): Collection;

    public function mark(string $staffUuid, array $data, ?User $actor): StaffAttendance;
}
