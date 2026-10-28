<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Payroll\ReasonRequest;
use App\Http\Requests\Payroll\StoreSalaryAdvanceRequest;
use App\Http\Resources\Payroll\SalaryAdvanceResource;
use App\Models\Staff;
use App\Services\Payroll\SalaryAdvanceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SalaryAdvanceController extends Controller
{
    public function __construct(private readonly SalaryAdvanceService $advances) {}

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'staff_uuid' => ['nullable', 'uuid'],
            'status' => ['nullable', 'in:active,settled,cancelled'],
        ]);

        return $this->success(SalaryAdvanceResource::collection($this->advances->list($filters, (int) $request->integer('per_page', 15))), 'Advances retrieved successfully.');
    }

    public function store(StoreSalaryAdvanceRequest $request): JsonResponse
    {
        $staff = Staff::query()->where('uuid', $request->validated('staff_uuid'))->firstOrFail();
        $advance = $this->advances->issue($staff, $request->validated(), $request->user());

        return $this->created(new SalaryAdvanceResource($advance), 'Advance recorded.');
    }

    public function cancel(ReasonRequest $request, string $advance): JsonResponse
    {
        $cancelled = $this->advances->cancel($this->advances->find($advance), $request->validated('reason'), $request->user());

        return $this->success(new SalaryAdvanceResource($cancelled), 'Advance cancelled.');
    }
}
