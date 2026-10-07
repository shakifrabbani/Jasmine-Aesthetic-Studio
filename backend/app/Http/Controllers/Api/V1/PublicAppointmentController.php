<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Public\CheckAvailabilityRequest;
use App\Http\Requests\Public\StorePublicAppointmentRequest;
use App\Http\Resources\AppointmentResource;
use App\Services\Interfaces\PublicBookingServiceInterface;
use Illuminate\Http\JsonResponse;

/**
 * The one deliberate exception to "public/* never mutates anything"
 * (PublicController's own docblock) — a guest appointment request. Kept as
 * its own controller specifically so that promise stays true for everything
 * else under public/.
 *
 * There is deliberately no checkout here any more: ringing up a paid sale
 * is a till action and lives behind a Branch Admin's login (PosController).
 */
class PublicAppointmentController extends Controller
{
    public function __construct(private readonly PublicBookingServiceInterface $bookings) {}

    public function checkAvailability(CheckAvailabilityRequest $request): JsonResponse
    {
        $this->bookings->checkAvailability(
            $request->validated('service_uuid'),
            $request->validated('staff_uuid'),
            $request->validated('scheduled_at'),
            $request->validated('branch_uuid'),
        );

        return $this->success(['available' => true], 'That slot is available.');
    }

    public function store(StorePublicAppointmentRequest $request): JsonResponse
    {
        $bookings = $this->bookings->book($request->validated());

        return $this->created(
            AppointmentResource::collection($bookings),
            'Appointment request submitted — we\'ll confirm shortly.',
        );
    }
}
