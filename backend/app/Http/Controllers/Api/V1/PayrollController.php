<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Payroll\GeneratePayrollRequest;
use App\Http\Requests\Payroll\ReasonRequest;
use App\Http\Resources\Payroll\PayrollResource;
use App\Models\Staff;
use App\Services\Payroll\PayrollService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The payroll workflow. Everything here is for admins; approving and voiding
 * (the steps that commit or undo salary spending) are routed to the Super
 * Admin only — see routes/api/v1.php.
 */
class PayrollController extends Controller
{
    public function __construct(private readonly PayrollService $payrolls) {}

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'period' => ['nullable', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'status' => ['nullable', 'in:draft,pending_approval,approved,voided'],
            'payment_status' => ['nullable', 'in:unpaid,partially_paid,paid'],
            'staff_uuid' => ['nullable', 'uuid'],
            'search' => ['nullable', 'string', 'max:100'],
        ]);

        return $this->success(PayrollResource::collection($this->payrolls->list($filters, (int) $request->integer('per_page', 15))), 'Payrolls retrieved successfully.');
    }

    public function show(string $payroll): JsonResponse
    {
        return $this->success(new PayrollResource($this->payrolls->detail($this->payrolls->find($payroll))), 'Payroll retrieved successfully.');
    }

    /** The numbers a generate would produce right now — nothing is saved. */
    public function preview(Request $request): JsonResponse
    {
        $data = $request->validate([
            'staff_uuid' => ['required', 'uuid', 'exists:staff,uuid'],
            'period' => ['required', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
        ]);
        $staff = Staff::query()->where('uuid', $data['staff_uuid'])->firstOrFail();
        $calc = $this->payrolls->preview($staff, $data['period']);

        return $this->success([
            'period' => $calc['period'],
            'has_profile' => $calc['terms'] !== null,
            'salary_type' => $calc['salary_type']?->value,
            'salary_type_label' => $calc['salary_type']?->label(),
            'base_amount' => $calc['base_amount'],
            'commission_amount' => $calc['commission_amount'],
            'commission_sales' => count($calc['commission_lines']),
            'clawbacks' => count($calc['clawbacks']),
            'period_sales' => $calc['period_sales'],
            'incentive_amount' => $calc['incentive_amount'],
            'other_earnings' => $calc['other_earnings'],
            'other_deductions' => $calc['other_deductions'],
            'advance_recovery' => $calc['advance_recovery'],
            'gross_amount' => $calc['gross_amount'],
            'total_deductions' => $calc['total_deductions'],
            'net_payable' => $calc['net_payable'],
        ], 'Payroll preview calculated.');
    }

    public function store(GeneratePayrollRequest $request): JsonResponse
    {
        $staff = Staff::query()->where('uuid', $request->validated('staff_uuid'))->firstOrFail();
        $payroll = $this->payrolls->generate($staff, $request->validated('period'), $request->validated('notes'), $request->user());

        return $this->created(new PayrollResource($payroll), 'Payroll generated.');
    }

    public function recalculate(Request $request, string $payroll): JsonResponse
    {
        return $this->success(new PayrollResource($this->payrolls->regenerate($this->payrolls->find($payroll), $request->user())), 'Payroll recalculated.');
    }

    public function submit(Request $request, string $payroll): JsonResponse
    {
        return $this->success(new PayrollResource($this->payrolls->submit($this->payrolls->find($payroll), $request->user())), 'Payroll sent for approval.');
    }

    public function returnToDraft(Request $request, string $payroll): JsonResponse
    {
        return $this->success(new PayrollResource($this->payrolls->returnToDraft($this->payrolls->find($payroll), $request->user())), 'Payroll sent back to draft.');
    }

    public function approve(Request $request, string $payroll): JsonResponse
    {
        return $this->success(new PayrollResource($this->payrolls->approve($this->payrolls->find($payroll), $request->user())), 'Payroll approved.');
    }

    public function void(ReasonRequest $request, string $payroll): JsonResponse
    {
        return $this->success(new PayrollResource($this->payrolls->void($this->payrolls->find($payroll), $request->validated('reason'), $request->user())), 'Payroll voided.');
    }
}
