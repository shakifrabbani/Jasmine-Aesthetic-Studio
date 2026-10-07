<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use Illuminate\Support\Collection;

interface DashboardServiceInterface
{
    public function stats(): array;

    public function revenueChart(int $months = 12): Collection;

    /** @return Collection<int, array{method: string, label: string, amount: float}> */
    public function paymentMethodBreakdown(): Collection;

    public function recentCustomers(int $limit = 5): Collection;

    public function recentBookings(int $limit = 5): Collection;

    public function recentActivities(int $limit = 8): Collection;

    /**
     * Bookings for a month, grouped by `Y-m-d` so the frontend calendar can
     * index straight into a day without scanning the whole list.
     *
     * @return array{year: int, month: int, days: array<string, Collection>}
     */
    public function calendar(?int $year = null, ?int $month = null): array;
}
