<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Staff;
use App\Models\StaffAttendance;
use App\Models\User;
use App\Repositories\Interfaces\StaffAttendanceRepositoryInterface;
use App\Repositories\Interfaces\StaffRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\StaffAttendanceServiceInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Arr;

final class StaffAttendanceService implements StaffAttendanceServiceInterface
{
    public function __construct(
        private readonly StaffAttendanceRepositoryInterface $repository,
        private readonly StaffRepositoryInterface $staffRepository,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function listForStaff(string $staffUuid): Collection
    {
        return $this->repository->forStaff($this->resolveStaffId($staffUuid));
    }

    public function mark(string $staffUuid, array $data, ?User $actor): StaffAttendance
    {
        $staff = $this->findStaff($staffUuid);

        $attendance = $this->repository->markAttendance([
            ...Arr::only($data, ['date', 'status', 'check_in', 'check_out', 'notes']),
            'staff_id' => $staff->id,
        ]);

        $this->activityLog->log(
            $actor,
            'staff.attendance_marked',
            "Marked {$data['status']} for \"{$staff->name}\" on {$data['date']}",
            $staff,
        );

        return $attendance;
    }

    private function resolveStaffId(string $staffUuid): int
    {
        return $this->findStaff($staffUuid)->id;
    }

    private function findStaff(string $staffUuid): Staff
    {
        return $this->staffRepository->findByUuid($staffUuid)
            ?? throw (new ModelNotFoundException)->setModel(Staff::class, [$staffUuid]);
    }
}
