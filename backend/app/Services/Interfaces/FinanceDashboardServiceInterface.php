<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

interface FinanceDashboardServiceInterface
{
    /** @return array{today_revenue: float, week_revenue: float, month_revenue: float, total_revenue: float, total_expenses: float, profit: float, outstanding_payments: float} */
    public function stats(): array;

    /** @return array<int, array{label: string, revenue: float}> */
    public function revenueChart(int $months = 12): array;

    /** @return array<int, array{label: string, expenses: float}> */
    public function expenseChart(int $months = 12): array;

    /** @return array<int, array{label: string, profit: float}> */
    public function profitChart(int $months = 12): array;

    /** @return array<int, array{label: string, appointments: float}> */
    public function appointmentChart(int $months = 12): array;

    /** @return array<int, array{label: string, revenue: float, bookings: int}> */
    public function popularServices(int $limit = 8): array;

    /** @return array<int, array{label: string, revenue: float, bookings: int}> */
    public function staffPerformance(int $limit = 8): array;
}
