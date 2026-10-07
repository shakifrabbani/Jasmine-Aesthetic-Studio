<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Staff\RequestLeaveRequest;
use App\Http\Requests\Staff\UpdateLeaveStatusRequest;
use App\Http\Resources\StaffLeaveResource;
use App\Services\Interfaces\StaffLeaveServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StaffLeaveController extends Controller
{
    public function __construct(private readonly StaffLeaveServiceInterface $leaves) {}

    public function index(string $staff): JsonResponse
    {
        return $this->success(
            StaffLeaveResource::collection($this->leaves->listForStaff($staff)),
            'Leave requests retrieved successfully.',
        );
    }

    public function store(RequestLeaveRequest $request, string $staff): JsonResponse
    {
        $leave = $this->leaves->request($staff, $request->validated(), $request->user());

        return $this->created(new StaffLeaveResource($leave), 'Leave requested successfully.');
    }

    public function updateStatus(UpdateLeaveStatusRequest $request, string $leave): JsonResponse
    {
        $updated = $this->leaves->updateStatus($leave, $request->validated('status'), $request->user());

        return $this->success(new StaffLeaveResource($updated), 'Leave status updated successfully.');
    }

    public function cancel(Request $request, string $leave): JsonResponse
    {
        $cancelled = $this->leaves->cancel($leave, $request->user());

        return $this->success(new StaffLeaveResource($cancelled), 'Leave request cancelled successfully.');
    }
}
