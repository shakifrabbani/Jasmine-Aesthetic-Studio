<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Appointment\AppointmentReasonRequest;
use App\Http\Requests\Appointment\AssignStaffRequest;
use App\Http\Requests\Appointment\AvailableSlotsRequest;
use App\Http\Requests\Appointment\RecordPaymentRequest;
use App\Http\Requests\Appointment\RescheduleAppointmentRequest;
use App\Http\Requests\Appointment\StoreAppointmentRequest;
use App\Http\Requests\Appointment\UpdateAppointmentRequest;
use App\Http\Resources\AppointmentResource;
use App\Services\Interfaces\AppointmentServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

class AppointmentController extends Controller
{
    public function __construct(private readonly AppointmentServiceInterface $appointments) {}

    public function index(): JsonResponse
    {
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(AppointmentResource::collection($this->appointments->list($perPage)), 'Appointments retrieved successfully.');
    }

    public function show(string $appointment): JsonResponse
    {
        return $this->success(new AppointmentResource($this->appointments->find($appointment)), 'Appointment retrieved successfully.');
    }

    public function store(StoreAppointmentRequest $request): JsonResponse
    {
        $booking = $this->appointments->book($request->validated(), $request->user());

        return $this->created(new AppointmentResource($booking), 'Appointment booked successfully.');
    }

    public function update(UpdateAppointmentRequest $request, string $appointment): JsonResponse
    {
        $updated = $this->appointments->update($appointment, $request->validated(), $request->user());

        return $this->success(new AppointmentResource($updated), 'Appointment updated successfully.');
    }

    public function approve(Request $request, string $appointment): JsonResponse
    {
        $updated = $this->appointments->approve($appointment, $request->user());

        return $this->success(new AppointmentResource($updated), 'Appointment approved successfully.');
    }

    public function reject(AppointmentReasonRequest $request, string $appointment): JsonResponse
    {
        $updated = $this->appointments->reject($appointment, $request->validated('reason'), $request->user());

        return $this->success(new AppointmentResource($updated), 'Appointment rejected successfully.');
    }

    public function cancel(AppointmentReasonRequest $request, string $appointment): JsonResponse
    {
        $updated = $this->appointments->cancel($appointment, $request->validated('reason'), $request->user());

        return $this->success(new AppointmentResource($updated), 'Appointment cancelled successfully.');
    }

    public function complete(Request $request, string $appointment): JsonResponse
    {
        $updated = $this->appointments->completeAndInvoice($appointment, $request->user());

        return $this->success(new AppointmentResource($updated), 'Appointment marked as completed.');
    }

    public function markNoShow(Request $request, string $appointment): JsonResponse
    {
        $updated = $this->appointments->markNoShow($appointment, $request->user());

        return $this->success(new AppointmentResource($updated), 'Appointment marked as no-show.');
    }

    public function reschedule(RescheduleAppointmentRequest $request, string $appointment): JsonResponse
    {
        $updated = $this->appointments->reschedule($appointment, $request->validated('scheduled_at'), $request->user());

        return $this->success(new AppointmentResource($updated), 'Appointment rescheduled successfully.');
    }

    public function destroy(Request $request, string $appointment): JsonResponse
    {
        $this->appointments->delete($appointment, $request->user());

        return $this->deleted('Appointment deleted successfully.');
    }

    public function assignStaff(AssignStaffRequest $request, string $appointment): JsonResponse
    {
        $updated = $this->appointments->assignStaff($appointment, $request->validated('staff_uuid'), $request->user());

        return $this->success(new AppointmentResource($updated), 'Staff assigned successfully.');
    }

    public function recordPayment(RecordPaymentRequest $request, string $appointment): JsonResponse
    {
        $updated = $this->appointments->recordPayment($appointment, $request->validated(), $request->user());

        return $this->success(new AppointmentResource($updated), 'Payment recorded successfully.');
    }

    public function sendReminder(Request $request, string $appointment): JsonResponse
    {
        try {
            $updated = $this->appointments->sendReminder($appointment, $request->user());
        } catch (RuntimeException $e) {
            return $this->error($e->getMessage(), 422);
        }

        return $this->success(new AppointmentResource($updated), 'Reminder sent successfully.');
    }

    public function availableSlots(AvailableSlotsRequest $request): JsonResponse
    {
        $slots = $this->appointments->availableSlots(
            $request->validated('staff_uuid'),
            $request->validated('service_uuid'),
            $request->validated('date'),
        );

        return $this->success($slots, 'Available slots retrieved successfully.');
    }

    public function forCustomer(string $customer): JsonResponse
    {
        return $this->success(
            AppointmentResource::collection($this->appointments->listForCustomer($customer)),
            'Customer appointment history retrieved successfully.',
        );
    }

    public function calendar(Request $request): JsonResponse
    {
        $calendar = $this->appointments->calendar(
            $request->has('year') ? (int) $request->integer('year') : null,
            $request->has('month') ? (int) $request->integer('month') : null,
        );

        return $this->success([
            'year' => $calendar['year'],
            'month' => $calendar['month'],
            'days' => $calendar['days']->map(
                fn ($bookings) => AppointmentResource::collection($bookings)->resolve(),
            ),
        ], 'Calendar retrieved successfully.');
    }
}
