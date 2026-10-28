<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Payroll\ReasonRequest;
use App\Http\Requests\Payroll\RecordPayrollPaymentRequest;
use App\Http\Resources\Payroll\PayrollPaymentResource;
use App\Services\Payroll\PayrollPaymentService;
use App\Services\Payroll\PayrollService;
use Illuminate\Http\JsonResponse;

class PayrollPaymentController extends Controller
{
    public function __construct(
        private readonly PayrollPaymentService $payments,
        private readonly PayrollService $payrolls,
    ) {}

    public function store(RecordPayrollPaymentRequest $request, string $payroll): JsonResponse
    {
        $payment = $this->payments->record(
            $this->payrolls->find($payroll),
            $request->safe()->except('receipt'),
            $request->file('receipt'),
            $request->user(),
        );

        return $this->created(new PayrollPaymentResource($payment), 'Payment recorded.');
    }

    public function reverse(ReasonRequest $request, string $payment): JsonResponse
    {
        $reversed = $this->payments->reverse($this->payments->find($payment), $request->validated('reason'), $request->user());

        return $this->success(new PayrollPaymentResource($reversed), 'Payment reversed.');
    }
}
