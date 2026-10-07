<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use Illuminate\Support\Collection;

/**
 * Read-only aggregation queries backing the dashboard. Deliberately its own
 * repository rather than methods scattered across Booking/Customer/Staff
 * repositories: these are cross-entity reporting queries that belong to the
 * dashboard use-case, not to any single model's data access.
 */
interface DashboardRepositoryInterface
{
    /** @return array{total_revenue: float, today_revenue: float, month_revenue: float, year_revenue: float, total_expenses: float, profit: float, customers: int, staff: int, services: int, bookings: int, pending: int, completed: int, cancelled: int} */
    public function stats(): array;

    /**
     * Total collected (completed, non-refunded Payments) per method, so
     * admin can see how much of the till is cash vs card vs bank transfer
     * vs online — covers every source: kiosk checkouts, and any payment
     * recorded against a website-originated booking's invoice.
     *
     * @return Collection<int, array{method: string, label: string, amount: float}>
     */
    public function paymentMethodBreakdown(): Collection;

    /**
     * Revenue per calendar month for the last $months months, oldest first,
     * including months with no bookings (so the chart has no gaps).
     *
     * @return Collection<int, array{month: string, label: string, revenue: float, bookings: int}>
     */
    public function monthlyRevenue(int $months = 12): Collection;

    public function recentCustomers(int $limit = 5): Collection;

    public function recentBookings(int $limit = 5): Collection;

    public function recentActivities(int $limit = 8): Collection;

    /** Bookings for a given month, for the calendar view. */
    public function bookingsForMonth(int $year, int $month): Collection;
}
