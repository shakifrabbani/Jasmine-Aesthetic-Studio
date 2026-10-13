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
 * The salon keeps three money figures, each with one definition wherever it
 * appears. They answer different questions and are not expected to be equal:
 *
 * - Sales (POS dashboard, POS Sales, the Super Admin's branch cards):
 *   invoice totals by issue date, voided and deleted bills excluded.
 *   Sales = collected + outstanding (+ bills fully refunded but not voided).
 * - Collected (salon Dashboard, Payments, "collected today"): completed
 *   payments by the day they were taken; a refund or void removes them.
 * - Service revenue (this module and Reports): SUM(bookings.price) WHERE
 *   status = 'completed', by appointment date — what was charged for
 *   services after discount, attributable to a staff member and a service.
 *   It leaves out bill lines that are not a service (retail, add-ons), and
 *   a voided bill's appointments (cancelled by the void).
 *
 * `outstanding_payments` below is the invoice ledger's figure: what is still
 * owed on unpaid and part-paid bills.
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
