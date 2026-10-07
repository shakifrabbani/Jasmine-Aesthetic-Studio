<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Staff\StoreStaffRequest;
use App\Http\Requests\Staff\SyncStaffServicesRequest;
use App\Http\Requests\Staff\UpdateStaffRequest;
use App\Http\Requests\Staff\UpdateStaffWorkingHoursRequest;
use App\Http\Resources\StaffResource;
use App\Http\Resources\StaffWorkingHourResource;
use App\Services\Interfaces\StaffServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Update is PUT + method-spoofing for photo uploads — see ServiceController's docblock for why. */
class StaffController extends Controller
{
    public function __construct(private readonly StaffServiceInterface $staff) {}

    public function index(): JsonResponse
    {
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(StaffResource::collection($this->staff->list($perPage)), 'Staff retrieved successfully.');
    }

    public function show(string $staff): JsonResponse
    {
        return $this->success(new StaffResource($this->staff->find($staff)), 'Staff member retrieved successfully.');
    }

    public function store(StoreStaffRequest $request): JsonResponse
    {
        $member = $this->staff->create($request->safe()->except('photo'), $request->file('photo'), $request->user());

        return $this->created(new StaffResource($member), 'Staff member created successfully.');
    }

    public function update(UpdateStaffRequest $request, string $staff): JsonResponse
    {
        $updated = $this->staff->update(
            $staff,
            $request->safe()->except('photo'),
            $request->file('photo'),
            $request->user(),
        );

        return $this->success(new StaffResource($updated), 'Staff member updated successfully.');
    }

    public function destroy(Request $request, string $staff): JsonResponse
    {
        $this->staff->delete($staff, $request->user());

        return $this->deleted('Staff member deleted successfully.');
    }

    /**
     * Replaces the staff member's whole qualification list — the set of
     * services they're allowed to be booked for — not an incremental add.
     */
    public function syncServices(SyncStaffServicesRequest $request, string $staff): JsonResponse
    {
        $updated = $this->staff->syncServices($staff, $request->validated('service_uuids'), $request->user());

        return $this->success(new StaffResource($updated), 'Qualified services updated successfully.');
    }

    public function workingHours(string $staff): JsonResponse
    {
        return $this->success(
            StaffWorkingHourResource::collection($this->staff->workingHours($staff)),
            'Working hours retrieved successfully.',
        );
    }

    public function updateWorkingHours(UpdateStaffWorkingHoursRequest $request, string $staff): JsonResponse
    {
        $hours = $this->staff->updateWorkingHours($staff, $request->validated('hours'), $request->user());

        return $this->success(StaffWorkingHourResource::collection($hours), 'Working hours updated successfully.');
    }
}
