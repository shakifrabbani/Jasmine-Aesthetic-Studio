<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\StaffLeave;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;

interface StaffLeaveServiceInterface
{
    /** @return Collection<int, StaffLeave> */
    public function listForStaff(string $staffUuid): Collection;

    public function request(string $staffUuid, array $data, ?User $actor): StaffLeave;

    /**
     * Approving a leave whose range covers today also flips the staff
     * member's status to `on_leave` — a one-time side effect at approval
     * time, not a live-derived value. There's no scheduled job (yet) to
     * flip it back to `active` once the leave period ends; do that manually
     * or via the staff edit form until one exists.
     */
    public function updateStatus(string $leaveUuid, string $status, ?User $actor): StaffLeave;

    /**
     * Distinct from a rejection: cancel is the *requester's* (or an admin's
     * on their behalf) own change of mind, available from `pending` or a
     * still-upcoming/ongoing `approved` leave — not a decision on the
     * request. If the cancelled leave was the reason `staff.status` was
     * flipped to `on_leave`, this flips it back to `active`.
     */
    public function cancel(string $leaveUuid, ?User $actor): StaffLeave;
}
