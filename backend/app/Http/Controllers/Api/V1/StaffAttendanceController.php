<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Staff\MarkAttendanceRequest;
use App\Http\Resources\StaffAttendanceResource;
use App\Services\Interfaces\StaffAttendanceServiceInterface;
use Illuminate\Http\JsonResponse;

class StaffAttendanceController extends Controller
{
    public function __construct(private readonly StaffAttendanceServiceInterface $attendance) {}

    public function index(string $staff): JsonResponse
    {
        return $this->success(
            StaffAttendanceResource::collection($this->attendance->listForStaff($staff)),
            'Attendance retrieved successfully.',
        );
    }

    public function store(MarkAttendanceRequest $request, string $staff): JsonResponse
    {
        $record = $this->attendance->mark($staff, $request->validated(), $request->user());

        return $this->success(new StaffAttendanceResource($record), 'Attendance marked successfully.');
    }
}
