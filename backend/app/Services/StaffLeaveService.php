<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\LeaveStatus;
use App\Enums\StaffStatus;
use App\Models\Staff;
use App\Models\StaffLeave;
use App\Models\User;
use App\Repositories\Interfaces\StaffLeaveRepositoryInterface;
use App\Repositories\Interfaces\StaffRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\StaffLeaveServiceInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;

final class StaffLeaveService implements StaffLeaveServiceInterface
{
    public function __construct(
        private readonly StaffLeaveRepositoryInterface $repository,
        private readonly StaffRepositoryInterface $staffRepository,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function listForStaff(string $staffUuid): Collection
    {
        return $this->repository->forStaff($this->findStaff($staffUuid)->id);
    }

    public function request(string $staffUuid, array $data, ?User $actor): StaffLeave
    {
        $staff = $this->findStaff($staffUuid);

        /** @var StaffLeave $leave */
        $leave = $this->repository->create([
            ...Arr::only($data, ['leave_type', 'start_date', 'end_date', 'reason']),
            'staff_id' => $staff->id,
            'status' => LeaveStatus::Pending->value,
        ]);

        $this->activityLog->log($actor, 'staff.leave_requested', "Leave requested for \"{$staff->name}\"", $staff);

        return $leave;
    }

    public function updateStatus(string $leaveUuid, string $status, ?User $actor): StaffLeave
    {
        $leave = $this->repository->updateByUuid($leaveUuid, ['status' => $status]);
        // Lazy-loaded — updateByUuid() doesn't eager-load the relation.
        $staff = $leave->staff;

        if ($status === LeaveStatus::Approved->value && $this->coversToday($leave) && $staff) {
            $this->staffRepository->updateByUuid($staff->uuid, ['status' => StaffStatus::OnLeave->value]);
        }

        $this->activityLog->log(
            $actor,
            'staff.leave_'.$status,
            'Leave request '.$status.($staff ? " for \"{$staff->name}\"" : ''),
            $leave,
        );

        return $leave;
    }

    public function cancel(string $leaveUuid, ?User $actor): StaffLeave
    {
        $leave = $this->repository->updateByUuid($leaveUuid, ['status' => LeaveStatus::Cancelled->value]);
        // Lazy-loaded — updateByUuid() doesn't eager-load the relation.
        $staff = $leave->staff;

        if ($staff && $staff->status === StaffStatus::OnLeave && $this->coversToday($leave)) {
            $this->staffRepository->updateByUuid($staff->uuid, ['status' => StaffStatus::Active->value]);
        }

        $this->activityLog->log($actor, 'staff.leave_cancelled', 'Leave request cancelled'.($staff ? " for \"{$staff->name}\"" : ''), $leave);

        return $leave;
    }

    private function coversToday(StaffLeave $leave): bool
    {
        $today = Carbon::today();

        return $today->greaterThanOrEqualTo($leave->start_date) && $today->lessThanOrEqualTo($leave->end_date);
    }

    private function findStaff(string $staffUuid): Staff
    {
        return $this->staffRepository->findByUuid($staffUuid)
            ?? throw (new ModelNotFoundException)->setModel(Staff::class, [$staffUuid]);
    }
}
