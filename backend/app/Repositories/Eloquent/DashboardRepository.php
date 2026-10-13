<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Enums\BookingStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentTransactionStatus;
use App\Enums\ServiceStatus;
use App\Enums\StaffStatus;
use App\Models\ActivityLog;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\Payment;
use App\Models\Service;
use App\Models\Staff;
use App\Repositories\Interfaces\DashboardRepositoryInterface;
use App\Support\BranchContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class DashboardRepository implements DashboardRepositoryInterface
{
    public function stats(): array
    {
        // One grouped pass over bookings rather than six COUNT/SUM queries —
        // the per-status counts and both revenue figures all come from here.
        $byStatus = Booking::query()
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->get()
            ->keyBy(fn ($row) => $row->status instanceof BookingStatus ? $row->status->value : (string) $row->status);

        $completedValue = BookingStatus::Completed->value;

        $payments = fn () => Payment::query()->where('status', PaymentTransactionStatus::Completed->value);
        $todayRevenue = $payments()->whereDate('paid_at', Carbon::today())->sum('amount');
        $monthRevenue = $payments()->whereBetween('paid_at', [Carbon::now()->startOfMonth(), Carbon::now()->endOfMonth()])->sum('amount');
        $yearRevenue = $payments()->whereBetween('paid_at', [Carbon::now()->startOfYear(), Carbon::now()->endOfYear()])->sum('amount');
        $totalRevenue = (float) $payments()->sum('amount');
        $totalExpenses = (float) Expense::query()->sum('amount');

        // The dashboard predates the Appointments module's fuller lifecycle
        // (pending/approved/rejected/completed/cancelled) — these two cards
        // fold the new states into the closest of the original three rather
        // than growing the dashboard to five cards: "Pending" = not yet
        // resolved either way, "Cancelled" = resolved without happening.
        $pending = (int) ($byStatus[BookingStatus::Pending->value]->total ?? 0)
            + (int) ($byStatus[BookingStatus::Approved->value]->total ?? 0);
        $cancelled = (int) ($byStatus[BookingStatus::Cancelled->value]->total ?? 0)
            + (int) ($byStatus[BookingStatus::Rejected->value]->total ?? 0)
            + (int) ($byStatus[BookingStatus::NoShow->value]->total ?? 0);

        return [
            'total_revenue' => $totalRevenue,
            'today_revenue' => (float) $todayRevenue,
            'month_revenue' => (float) $monthRevenue,
            'year_revenue' => (float) $yearRevenue,
            'total_expenses' => $totalExpenses,
            'profit' => $totalRevenue - $totalExpenses,
            'customers' => $this->customerQuery()->count(),
            'staff' => Staff::query()->count(),
            'active_staff' => Staff::query()->where('status', StaffStatus::Active->value)->count(),
            'services' => Service::query()->where('status', ServiceStatus::Published->value)->count(),
            'bookings' => (int) $byStatus->sum('total'),
            'pending' => $pending,
            'completed' => (int) ($byStatus[$completedValue]->total ?? 0),
            'cancelled' => $cancelled,
        ];
    }

    public function paymentMethodBreakdown(): Collection
    {
        $rows = Payment::query()
            ->selectRaw('method, SUM(amount) as amount')
            ->where('status', PaymentTransactionStatus::Completed->value)
            ->groupBy('method')
            ->get()
            ->keyBy(fn ($row) => $row->method instanceof PaymentMethod ? $row->method->value : (string) $row->method);

        // Every known method appears even at zero, so the UI never has to
        // guess whether "Online" is missing because nobody's used it yet or
        // because the request failed.
        return collect(PaymentMethod::cases())->map(fn (PaymentMethod $method) => [
            'method' => $method->value,
            'label' => $method->label(),
            'amount' => (float) ($rows[$method->value]->amount ?? 0),
        ]);
    }

    public function monthlyRevenue(int $months = 12): Collection
    {
        $start = Carbon::now()->startOfMonth()->subMonths($months - 1);
        $end = Carbon::now()->endOfMonth();
        $expression = fn (string $column) => DB::connection()->getDriverName() === 'sqlite'
            ? "strftime('%Y-%m', {$column})"
            : "DATE_FORMAT({$column}, '%Y-%m')";
        $payments = Payment::query()
            ->selectRaw($expression('paid_at').' as month, SUM(amount) as revenue')
            ->where('status', PaymentTransactionStatus::Completed->value)
            ->whereBetween('paid_at', [$start, $end])->groupBy('month')->get()->keyBy('month');
        $bookings = Booking::query()
            ->selectRaw($expression('scheduled_at').' as month, COUNT(*) as total')
            ->whereBetween('scheduled_at', [$start, $end])->groupBy('month')->get()->keyBy('month');

        return collect(range(0, $months - 1))->map(function (int $offset) use ($start, $payments, $bookings): array {
            $cursor = $start->copy()->addMonths($offset);
            $key = $cursor->format('Y-m');

            return [
                'month' => $key, 'label' => $cursor->format('M'),
                'revenue' => (float) ($payments[$key]->revenue ?? 0),
                'bookings' => (int) ($bookings[$key]->total ?? 0),
            ];
        });
    }

    public function recentCustomers(int $limit = 5): Collection
    {
        return $this->customerQuery()
            ->withCount('bookings')
            ->withSum([
                'payments as total_spent' => fn ($q) => $q->where('status', PaymentTransactionStatus::Completed->value),
            ], 'amount')
            ->latest()
            ->limit($limit)
            ->get();
    }

    public function recentBookings(int $limit = 5): Collection
    {
        return Booking::query()
            ->with(['branch', 'customer:id,uuid,name,phone', 'staff:id,uuid,name', 'service:id,uuid,name'])
            ->latest('created_at')
            ->limit($limit)
            ->get();
    }

    public function recentActivities(int $limit = 8): Collection
    {
        return ActivityLog::query()
            ->with('user:id,uuid,name')
            ->latest()
            ->limit($limit)
            ->get();
    }

    /**
     * Customers are shared by every branch, so "a branch's customers" means
     * the ones who have actually visited it: a booking or an invoice there.
     * whereHas() applies Booking's/Invoice's branch scope, so this needs no
     * explicit branch id — with no branch in context it's simply everyone.
     */
    private function customerQuery(): Builder
    {
        return Customer::query()->when(
            app(BranchContext::class)->has(),
            fn (Builder $query) => $query->where(fn (Builder $q) => $q->whereHas('bookings')->orWhereHas('invoices')),
        );
    }

    public function bookingsForMonth(int $year, int $month): Collection
    {
        $start = Carbon::create($year, $month, 1)->startOfMonth();

        return Booking::query()
            ->with(['branch', 'customer:id,uuid,name', 'service:id,uuid,name'])
            ->whereBetween('scheduled_at', [$start, $start->copy()->endOfMonth()])
            ->orderBy('scheduled_at')
            ->get();
    }
}
