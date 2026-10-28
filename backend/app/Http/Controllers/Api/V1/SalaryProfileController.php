<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Payroll\StoreSalaryProfileRequest;
use App\Http\Resources\Payroll\SalaryProfileResource;
use App\Models\Staff;
use App\Services\Payroll\SalaryAdvanceService;
use App\Services\Payroll\SalaryProfileService;
use Illuminate\Http\JsonResponse;

/** A staff member's pay terms: the current ones, the history, and the advances still owed. */
class SalaryProfileController extends Controller
{
    public function __construct(
        private readonly SalaryProfileService $profiles,
        private readonly SalaryAdvanceService $advances,
    ) {}

    public function index(string $staff): JsonResponse
    {
        $member = Staff::query()->where('uuid', $staff)->firstOrFail();
        $current = $this->profiles->current($member);

        return $this->success([
            'current' => $current ? new SalaryProfileResource($current) : null,
            'history' => SalaryProfileResource::collection($this->profiles->history($member)),
            'advance_outstanding' => $this->advances->outstandingFor($member),
        ], 'Salary profile retrieved successfully.');
    }

    public function store(StoreSalaryProfileRequest $request, string $staff): JsonResponse
    {
        $member = Staff::query()->where('uuid', $staff)->firstOrFail();
        $profile = $this->profiles->create($member, $request->validated(), $request->user());

        return $this->created(new SalaryProfileResource($profile), 'Salary terms saved.');
    }
}
