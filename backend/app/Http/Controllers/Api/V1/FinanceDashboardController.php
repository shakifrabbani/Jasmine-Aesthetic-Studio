<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Interfaces\FinanceDashboardServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FinanceDashboardController extends Controller
{
    public function __construct(private readonly FinanceDashboardServiceInterface $dashboard) {}

    public function stats(): JsonResponse
    {
        return $this->success($this->dashboard->stats(), 'Finance stats retrieved successfully.');
    }

    public function revenueChart(Request $request): JsonResponse
    {
        return $this->success($this->dashboard->revenueChart((int) $request->integer('months', 12)), 'Revenue chart retrieved successfully.');
    }

    public function expenseChart(Request $request): JsonResponse
    {
        return $this->success($this->dashboard->expenseChart((int) $request->integer('months', 12)), 'Expense chart retrieved successfully.');
    }

    public function profitChart(Request $request): JsonResponse
    {
        return $this->success($this->dashboard->profitChart((int) $request->integer('months', 12)), 'Profit chart retrieved successfully.');
    }

    public function appointmentChart(Request $request): JsonResponse
    {
        return $this->success($this->dashboard->appointmentChart((int) $request->integer('months', 12)), 'Appointment chart retrieved successfully.');
    }

    public function popularServices(Request $request): JsonResponse
    {
        return $this->success($this->dashboard->popularServices((int) $request->integer('limit', 8)), 'Popular services retrieved successfully.');
    }

    public function staffPerformance(Request $request): JsonResponse
    {
        return $this->success($this->dashboard->staffPerformance((int) $request->integer('limit', 8)), 'Staff performance retrieved successfully.');
    }
}
