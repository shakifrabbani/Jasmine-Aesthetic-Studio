<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Finance\StorePaymentRequest;
use App\Http\Resources\PaymentResource;
use App\Models\Payment;
use App\Services\Interfaces\CashRegisterServiceInterface;
use App\Services\Interfaces\PaymentServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PaymentController extends Controller
{
    public function __construct(private readonly PaymentServiceInterface $payments) {}

    public function index(): JsonResponse
    {
        $this->authorize('viewAny', Payment::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(PaymentResource::collection($this->payments->list($perPage)), 'Payments retrieved successfully.');
    }

    public function show(string $payment): JsonResponse
    {
        $found = $this->payments->find($payment);
        $this->authorize('view', $found);

        return $this->success(new PaymentResource($found), 'Payment retrieved successfully.');
    }

    public function forInvoice(string $invoice): JsonResponse
    {
        return $this->success(
            PaymentResource::collection($this->payments->forInvoice($invoice)),
            'Invoice payments retrieved successfully.',
        );
    }

    public function store(StorePaymentRequest $request): JsonResponse
    {
        $this->authorize('create', Payment::class);
        $payment = $this->payments->record($request->validated(), $request->user());

        return $this->created(new PaymentResource($payment), 'Payment recorded successfully.');
    }

    public function refund(Request $request, string $payment): JsonResponse
    {
        $this->authorize('update', $this->payments->find($payment));
        // Optional: the open counter session a cash refund is paid out of.
        $request->validate(['cash_session_uuid' => ['nullable', 'uuid']]);
        $drawer = $request->filled('cash_session_uuid') ? app(CashRegisterServiceInterface::class)->find($request->input('cash_session_uuid')) : null;
        $refunded = $this->payments->refund($payment, $request->user(), $drawer);

        return $this->success(new PaymentResource($refunded), 'Payment refunded successfully.');
    }
}
