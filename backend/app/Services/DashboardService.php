<?php

declare(strict_types=1);

namespace App\Services;

use App\Repositories\Interfaces\DashboardRepositoryInterface;
use App\Services\Interfaces\DashboardServiceInterface;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

final class DashboardService implements DashboardServiceInterface
{
    /** Clamps for caller-supplied limits, so a query string can't ask for 10k rows. */
    private const int MAX_MONTHS = 24;

    private const int MAX_LIMIT = 50;

    public function __construct(private readonly DashboardRepositoryInterface $repository) {}

    public function stats(): array
    {
        return $this->repository->stats();
    }

    public function revenueChart(int $months = 12): Collection
    {
        return $this->repository->monthlyRevenue($this->clamp($months, 1, self::MAX_MONTHS));
    }

    public function paymentMethodBreakdown(): Collection
    {
        return $this->repository->paymentMethodBreakdown();
    }

    public function recentCustomers(int $limit = 5): Collection
    {
        return $this->repository->recentCustomers($this->clamp($limit, 1, self::MAX_LIMIT));
    }

    public function recentBookings(int $limit = 5): Collection
    {
        return $this->repository->recentBookings($this->clamp($limit, 1, self::MAX_LIMIT));
    }

    public function recentActivities(int $limit = 8): Collection
    {
        return $this->repository->recentActivities($this->clamp($limit, 1, self::MAX_LIMIT));
    }

    public function calendar(?int $year = null, ?int $month = null): array
    {
        $now = Carbon::now();
        $year ??= $now->year;
        $month ??= $now->month;

        $bookings = $this->repository->bookingsForMonth($year, $month);

        return [
            'year' => $year,
            'month' => $month,
            'days' => $bookings->groupBy(fn ($booking) => $booking->scheduled_at->format('Y-m-d')),
        ];
    }

    private function clamp(int $value, int $min, int $max): int
    {
        return max($min, min($value, $max));
    }
}
