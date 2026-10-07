<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\BookingStatus;
use App\Models\Booking;
use App\Models\Coupon;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\Payment;
use App\Models\Service;
use App\Models\Staff;
use App\Services\Interfaces\ReportServiceInterface;
use Illuminate\Database\Eloquent\Builder;

final class ReportService implements ReportServiceInterface
{
    public function revenue(array $filters): array
    {
        $query = $this->bookingQuery($filters)->where('status', BookingStatus::Completed->value);

        $byDay = (clone $query)
            ->selectRaw('DATE(scheduled_at) as day, SUM(price) as revenue, COUNT(*) as bookings')
            ->groupBy('day')->orderBy('day')->get();

        return [
            'total_revenue' => (float) (clone $query)->sum('price'),
            'total_bookings' => (clone $query)->count(),
            'by_day' => $byDay->map(fn ($r) => ['date' => $r->day, 'revenue' => (float) $r->revenue, 'bookings' => (int) $r->bookings])->all(),
        ];
    }

    public function appointments(array $filters): array
    {
        $query = $this->bookingQuery($filters);

        $byStatus = (clone $query)->selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status');

        return [
            'total' => (clone $query)->count(),
            'by_status' => collect(BookingStatus::cases())->mapWithKeys(fn ($case) => [$case->value => (int) ($byStatus[$case->value] ?? 0)])->all(),
        ];
    }

    public function customers(array $filters): array
    {
        $rows = $this->bookingQuery($filters)
            ->where('bookings.status', BookingStatus::Completed->value)
            ->join('customers', 'customers.id', '=', 'bookings.customer_id')
            ->selectRaw('customers.uuid, customers.name, customers.phone, SUM(bookings.price) as total_spent, COUNT(*) as visits')
            ->groupBy('customers.id', 'customers.uuid', 'customers.name', 'customers.phone')
            ->orderByDesc('total_spent')
            ->limit(50)
            ->get();

        return [
            'customers' => $rows->map(fn ($r) => [
                'uuid' => $r->uuid, 'name' => $r->name, 'phone' => $r->phone,
                'total_spent' => (float) $r->total_spent, 'visits' => (int) $r->visits,
            ])->all(),
        ];
    }

    public function staffPerformance(array $filters): array
    {
        $rows = $this->bookingQuery($filters)
            ->where('bookings.status', BookingStatus::Completed->value)
            ->join('staff', 'staff.id', '=', 'bookings.staff_id')
            ->selectRaw('staff.uuid, staff.name, staff.designation, SUM(bookings.price) as revenue, COUNT(*) as bookings')
            ->groupBy('staff.id', 'staff.uuid', 'staff.name', 'staff.designation')
            ->orderByDesc('revenue')
            ->get();

        return [
            'staff' => $rows->map(fn ($r) => [
                'uuid' => $r->uuid, 'name' => $r->name, 'designation' => $r->designation,
                'revenue' => (float) $r->revenue, 'bookings' => (int) $r->bookings,
            ])->all(),
        ];
    }

    public function servicePerformance(array $filters): array
    {
        $rows = $this->bookingQuery($filters)
            ->where('bookings.status', BookingStatus::Completed->value)
            ->join('services', 'services.id', '=', 'bookings.service_id')
            ->selectRaw('services.uuid, services.name, services.category, SUM(bookings.price) as revenue, COUNT(*) as bookings')
            ->groupBy('services.id', 'services.uuid', 'services.name', 'services.category')
            ->orderByDesc('revenue')
            ->get();

        return [
            'services' => $rows->map(fn ($r) => [
                'uuid' => $r->uuid, 'name' => $r->name, 'category' => $r->category,
                'revenue' => (float) $r->revenue, 'bookings' => (int) $r->bookings,
            ])->all(),
        ];
    }

    public function expenses(array $filters): array
    {
        $query = Expense::query();
        $this->applyDateRange($query, $filters, 'date');

        // Query builder, not Eloquent — Expense::category is cast to
        // ExpenseCategory, which a raw ->selectRaw()->get() on the model
        // would still hydrate as an enum instance rather than a plain string.
        $byCategory = (clone $query)->toBase()->selectRaw('category, SUM(amount) as total, COUNT(*) as count')->groupBy('category')->get();

        return [
            'total' => (float) (clone $query)->sum('amount'),
            'by_category' => $byCategory->map(fn ($r) => ['category' => $r->category, 'total' => (float) $r->total, 'count' => (int) $r->count])->all(),
        ];
    }

    public function payments(array $filters): array
    {
        $query = Payment::query();
        $this->applyDateRange($query, $filters, 'paid_at');

        if ($method = ($filters['payment_method'] ?? null)) {
            $query->where('method', $method);
        }
        if ($status = ($filters['status'] ?? null)) {
            $query->where('status', $status);
        }

        // ->toBase() — same enum-cast-leak reason as expenses() above.
        $byMethod = (clone $query)->toBase()->selectRaw('method, status, SUM(amount) as total, COUNT(*) as count')->groupBy('method', 'status')->get();

        return [
            'total_collected' => (float) (clone $query)->where('status', 'completed')->sum('amount'),
            'total_refunded' => (float) (clone $query)->where('status', 'refunded')->sum('amount'),
            'by_method' => $byMethod->map(fn ($r) => [
                'method' => $r->method, 'status' => $r->status, 'total' => (float) $r->total, 'count' => (int) $r->count,
            ])->all(),
        ];
    }

    public function profitAndLoss(array $filters): array
    {
        $revenue = $this->bookingQuery($filters)->where('status', BookingStatus::Completed->value)->sum('price');

        $expenseQuery = Expense::query();
        $this->applyDateRange($expenseQuery, $filters, 'date');
        $expenses = $expenseQuery->sum('amount');

        return [
            'revenue' => (float) $revenue,
            'expenses' => (float) $expenses,
            'profit' => round((float) $revenue - (float) $expenses, 2),
        ];
    }

    public function coupons(array $filters): array
    {
        $query = Coupon::query()->withCount('redemptions')->withSum('redemptions', 'discount_applied');

        if ($dateFrom = ($filters['date_from'] ?? null)) {
            $query->whereHas('redemptions', fn (Builder $q) => $q->whereDate('redeemed_at', '>=', $dateFrom));
        }
        if ($dateTo = ($filters['date_to'] ?? null)) {
            $query->whereHas('redemptions', fn (Builder $q) => $q->whereDate('redeemed_at', '<=', $dateTo));
        }

        $coupons = $query->orderByDesc('redemptions_count')->get();

        return [
            'coupons' => $coupons->map(fn (Coupon $c) => [
                'code' => $c->code,
                'redemptions' => $c->redemptions_count,
                'total_discount' => (float) ($c->redemptions_sum_discount_applied ?? 0),
            ])->all(),
        ];
    }

    private function bookingQuery(array $filters): Builder
    {
        $query = Booking::query();
        $this->applyDateRange($query, $filters, 'scheduled_at');

        if ($staffUuid = ($filters['staff_uuid'] ?? null)) {
            $staffId = Staff::query()->where('uuid', $staffUuid)->value('id');
            $query->where('staff_id', $staffId);
        }
        if ($serviceUuid = ($filters['service_uuid'] ?? null)) {
            $serviceId = Service::query()->where('uuid', $serviceUuid)->value('id');
            $query->where('service_id', $serviceId);
        }
        if ($customerUuid = ($filters['customer_uuid'] ?? null)) {
            $customerId = Customer::query()->where('uuid', $customerUuid)->value('id');
            $query->where('customer_id', $customerId);
        }

        return $query;
    }

    private function applyDateRange(Builder $query, array $filters, string $column): void
    {
        if ($dateFrom = ($filters['date_from'] ?? null)) {
            $query->whereDate($column, '>=', $dateFrom);
        }
        if ($dateTo = ($filters['date_to'] ?? null)) {
            $query->whereDate($column, '<=', $dateTo);
        }
    }
}
