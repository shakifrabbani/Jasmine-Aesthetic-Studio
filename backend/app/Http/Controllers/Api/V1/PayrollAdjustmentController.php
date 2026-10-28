<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Payroll\StorePayrollAdjustmentRequest;
use App\Http\Requests\Payroll\UpdatePayrollAdjustmentRequest;
use App\Http\Resources\Payroll\PayrollAdjustmentResource;
use App\Models\Staff;
use App\Services\Payroll\PayrollAdjustmentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PayrollAdjustmentController extends Controller
{
    public function __construct(private readonly PayrollAdjustmentService $adjustments) {}

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'staff_uuid' => ['nullable', 'uuid'],
            'period' => ['nullable', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'kind' => ['nullable', 'in:earning,deduction'],
        ]);

        return $this->success(PayrollAdjustmentResource::collection($this->adjustments->list($filters, (int) $request->integer('per_page', 15))), 'Adjustments retrieved successfully.');
    }

    public function store(StorePayrollAdjustmentRequest $request): JsonResponse
    {
        $staff = Staff::query()->where('uuid', $request->validated('staff_uuid'))->firstOrFail();
        $adjustment = $this->adjustments->create($staff, $request->validated(), $request->user());

        return $this->created(new PayrollAdjustmentResource($adjustment), 'Adjustment saved.');
    }

    public function update(UpdatePayrollAdjustmentRequest $request, string $adjustment): JsonResponse
    {
        $updated = $this->adjustments->update($this->adjustments->find($adjustment), $request->validated(), $request->user());

        return $this->success(new PayrollAdjustmentResource($updated), 'Adjustment updated.');
    }

    public function destroy(Request $request, string $adjustment): JsonResponse
    {
        $this->adjustments->delete($this->adjustments->find($adjustment), $request->user());

        return $this->deleted('Adjustment removed.');
    }
}
