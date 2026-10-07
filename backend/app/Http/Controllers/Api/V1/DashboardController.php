<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ActivityLogResource;
use App\Http\Resources\BookingResource;
use App\Http\Resources\CustomerResource;
use App\Services\Interfaces\DashboardServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Split into one endpoint per dashboard section rather than a single fat
 * payload, so each panel caches and refetches independently in TanStack
 * Query — the stats row can poll frequently while the 12-month revenue chart
 * stays cached.
 */
class DashboardController extends Controller
{
    public function __construct(private readonly DashboardServiceInterface $dashboard) {}

    public function stats(): JsonResponse
    {
        return $this->success($this->dashboard->stats(), 'Dashboard stats retrieved successfully.');
    }

    public function revenue(Request $request): JsonResponse
    {
        $months = (int) $request->integer('months', 12);

        return $this->success(
            $this->dashboard->revenueChart($months),
            'Revenue chart retrieved successfully.',
        );
    }

    public function paymentMethods(): JsonResponse
    {
        return $this->success(
            $this->dashboard->paymentMethodBreakdown(),
            'Payment method breakdown retrieved successfully.',
        );
    }

    public function recentCustomers(Request $request): JsonResponse
    {
        $customers = $this->dashboard->recentCustomers((int) $request->integer('limit', 5));

        return $this->success(
            CustomerResource::collection($customers),
            'Recent customers retrieved successfully.',
        );
    }

    public function recentBookings(Request $request): JsonResponse
    {
        $bookings = $this->dashboard->recentBookings((int) $request->integer('limit', 5));

        return $this->success(
            BookingResource::collection($bookings),
            'Recent bookings retrieved successfully.',
        );
    }

    public function activities(Request $request): JsonResponse
    {
        $activities = $this->dashboard->recentActivities((int) $request->integer('limit', 8));

        return $this->success(
            ActivityLogResource::collection($activities),
            'Recent activities retrieved successfully.',
        );
    }

    public function calendar(Request $request): JsonResponse
    {
        $calendar = $this->dashboard->calendar(
            $request->has('year') ? (int) $request->integer('year') : null,
            $request->has('month') ? (int) $request->integer('month') : null,
        );

        return $this->success([
            'year' => $calendar['year'],
            'month' => $calendar['month'],
            'days' => $calendar['days']->map(
                fn ($bookings) => BookingResource::collection($bookings)->resolve(),
            ),
        ], 'Calendar retrieved successfully.');
    }
}
