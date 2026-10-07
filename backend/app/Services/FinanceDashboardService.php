<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\BookingStatus;
use App\Enums\InvoicePaymentStatus;
use App\Models\Booking;
use App\Models\Expense;
use App\Models\Invoice;
use App\Services\Interfaces\FinanceDashboardServiceInterface;
use Illuminate\Support\Carbon;

/**
 * "Revenue" here is deliberately the exact same definition Module 3's
 * DashboardRepository already uses — SUM(bookings.price) WHERE
 * status = 'completed', bucketed by scheduled_at — so this module's numbers
 * never quietly disagree with the main Dashboard's. Payments/Invoices track
 * cash actually collected (a different, complementary concept — see
 * `outstanding_payments` below), not "revenue" itself.
 */
final class FinanceDashboardService implements FinanceDashboardServiceInterface
{
    public function stats(): array
    {
        $today = Carbon::today();

        return [
            'today_revenue' => $this->revenueBetween($today->copy()->startOfDay(), $today->copy()->endOfDay()),
            'week_revenue' => $this->revenueBetween($today->copy()->startOfWeek(), $today->copy()->endOfWeek()),
            'month_revenue' => $this->revenueBetween($today->copy()->startOfMonth(), $today->copy()->endOfMonth()),
            'total_revenue' => $this->revenueBetween(null, null),
            'total_expenses' => (float) Expense::query()->sum('amount'),
            'profit' => $this->revenueBetween(null, null) - (float) Expense::query()->sum('amount'),
            'outstanding_payments' => (float) Invoice::query()
                ->whereIn('payment_status', [InvoicePaymentStatus::Unpaid->value, InvoicePaymentStatus::PartiallyPaid->value])
                ->selectRaw('SUM(total - paid_amount) as outstanding')
                ->value('outstanding') ?? 0.0,
        ];
    }

    public function revenueChart(int $months = 12): array
    {
        return $this->monthlySeries($months, function (Carbon $start, Carbon $end) {
            return ['revenue' => $this->revenueBetween($start, $end)];
        });
    }

    public function expenseChart(int $months = 12): array
    {
        return $this->monthlySeries($months, function (Carbon $start, Carbon $end) {
            $expenses = (float) Expense::query()->whereBetween('date', [$start->toDateString(), $end->toDateString()])->sum('amount');

            return ['expenses' => $expenses];
        });
    }

    public function profitChart(int $months = 12): array
    {
        return $this->monthlySeries($months, function (Carbon $start, Carbon $end) {
            $revenue = $this->revenueBetween($start, $end);
            $expenses = (float) Expense::query()->whereBetween('date', [$start->toDateString(), $end->toDateString()])->sum('amount');

            return ['profit' => round($revenue - $expenses, 2)];
        });
    }

    public function appointmentChart(int $months = 12): array
    {
        return $this->monthlySeries($months, function (Carbon $start, Carbon $end) {
            $count = Booking::query()->whereBetween('scheduled_at', [$start, $end])->count();

            return ['appointments' => $count];
        });
    }

    public function popularServices(int $limit = 8): array
    {
        return Booking::query()
            ->selectRaw('services.name as label, SUM(bookings.price) as revenue, COUNT(*) as bookings')
            ->join('services', 'services.id', '=', 'bookings.service_id')
            ->where('bookings.status', BookingStatus::Completed->value)
            ->groupBy('services.name')
            ->orderByDesc('revenue')
            ->limit($limit)
            ->get()
            ->map(fn ($row) => ['label' => $row->label, 'revenue' => (float) $row->revenue, 'bookings' => (int) $row->bookings])
            ->all();
    }

    public function staffPerformance(int $limit = 8): array
    {
        return Booking::query()
            ->selectRaw('staff.name as label, SUM(bookings.price) as revenue, COUNT(*) as bookings')
            ->join('staff', 'staff.id', '=', 'bookings.staff_id')
            ->where('bookings.status', BookingStatus::Completed->value)
            ->groupBy('staff.name')
            ->orderByDesc('revenue')
            ->limit($limit)
            ->get()
            ->map(fn ($row) => ['label' => $row->label, 'revenue' => (float) $row->revenue, 'bookings' => (int) $row->bookings])
            ->all();
    }

    private function revenueBetween(?Carbon $start, ?Carbon $end): float
    {
        $query = Booking::query()->where('status', BookingStatus::Completed->value);

        if ($start && $end) {
            $query->whereBetween('scheduled_at', [$start, $end]);
        }

        return (float) $query->sum('price');
    }

    /** @return array<int, array<string, mixed>> */
    private function monthlySeries(int $months, callable $valuesFor): array
    {
        $months = max(1, min($months, 24));
        $start = Carbon::now()->startOfMonth()->subMonths($months - 1);
        $series = [];

        for ($i = 0; $i < $months; $i++) {
            $monthStart = $start->copy()->addMonths($i);
            $monthEnd = $monthStart->copy()->endOfMonth();

            $series[] = [
                'label' => $monthStart->format('M'),
                'month' => $monthStart->format('Y-m'),
                ...$valuesFor($monthStart, $monthEnd),
            ];
        }

        return $series;
    }
}
