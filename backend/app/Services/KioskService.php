<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\BookingStatus;
use App\Enums\InvoicePaymentStatus;
use App\Enums\InvoiceSource;
use App\Enums\PaymentMethod;
use App\Enums\PaymentTransactionStatus;
use App\Models\Booking;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Payment;
use App\Models\Staff;
use App\Models\User;
use App\Services\Interfaces\KioskServiceInterface;
use App\Support\BranchContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;

/**
 * "Sales" here means invoice totals, not the Finance Dashboard's completed-
 * booking revenue — the Kiosk App section is showing what the till actually
 * rang up, paid or not, so admin can see and clear the day's unpaid bills.
 * Every query is branch-scoped by the models' BelongsToBranch scope, so a
 * Branch Admin only ever sees their own till.
 */
final class KioskService implements KioskServiceInterface
{
    public function __construct(private readonly BranchContext $branchContext) {}

    public function stats(): array
    {
        $today = Carbon::today();

        return [
            'today_sales' => $this->salesBetween($today->copy()->startOfDay(), $today->copy()->endOfDay()),
            'week_sales' => $this->salesBetween($today->copy()->startOfWeek(), $today->copy()->endOfWeek()),
            'month_sales' => $this->salesBetween($today->copy()->startOfMonth(), $today->copy()->endOfMonth()),
            'total_sales' => (float) $this->sales()->sum('total'),
            'collected' => (float) $this->sales()->sum('paid_amount'),
            'outstanding' => $this->outstanding(),
            'unpaid_count' => $this->unpaid()->count(),
        ];
    }

    public function dashboard(int $days = 14): array
    {
        $days = max(7, min($days, 60));
        $today = Carbon::today();
        $from = $today->copy()->subDays($days - 1);
        $todays = fn (): Builder => $this->sales()->whereDate('issue_date', $today->toDateString());

        $todaySales = (float) $todays()->sum('total');
        $todayBills = $todays()->count();

        return [
            'date' => $today->toDateString(),
            'branch' => $this->branchContext->branch()?->only(['uuid', 'name', 'code']),
            'today' => [
                'sales' => $todaySales,
                'bills' => $todayBills,
                'average_bill' => $todayBills > 0 ? round($todaySales / $todayBills, 2) : 0.0,
                'discounts' => (float) $todays()->sum('discount_amount'),
                'collected' => (float) $this->todaysPayments($today)->sum('amount'),
                'voided' => Invoice::query()
                    ->where('source', InvoiceSource::Kiosk->value)
                    ->where('payment_status', InvoicePaymentStatus::Cancelled->value)
                    ->whereDate('voided_at', $today->toDateString())
                    ->count(),
            ],
            'yesterday_sales' => $this->salesBetween($today->copy()->subDay(), $today->copy()->subDay()),
            'week_sales' => $this->salesBetween($today->copy()->startOfWeek(), $today->copy()->endOfWeek()),
            'month_sales' => $this->salesBetween($today->copy()->startOfMonth(), $today->copy()->endOfMonth()),
            'outstanding' => $this->outstanding(),
            'unpaid_count' => $this->unpaid()->count(),
            'by_method' => $this->byMethod($today),
            'daily' => $this->daily($from, $today),
            'top_items' => $this->topItems($today->copy()->startOfMonth(), $today),
            'by_cashier' => $this->byCashier($today),
            'by_staff' => $this->byStaff($today),
            'appointments' => $this->appointmentCounts($today),
            'upcoming' => $this->upcoming(),
            'recent_sales' => $this->recentSales(),
        ];
    }

    /** POS bills that count as sales — voided ones never do. */
    private function sales(): Builder
    {
        return Invoice::query()
            ->where('source', InvoiceSource::Kiosk->value)
            ->where('payment_status', '!=', InvoicePaymentStatus::Cancelled->value);
    }

    private function unpaid(): Builder
    {
        return $this->sales()->whereIn('payment_status', [InvoicePaymentStatus::Unpaid->value, InvoicePaymentStatus::PartiallyPaid->value]);
    }

    private function outstanding(): float
    {
        return (float) ($this->unpaid()->selectRaw('SUM(total - paid_amount) as outstanding')->value('outstanding') ?? 0.0);
    }

    private function salesBetween(Carbon $start, Carbon $end): float
    {
        return (float) $this->sales()->whereBetween('issue_date', self::dayRange($start, $end))->sum('total');
    }

    /**
     * Inclusive [first day, last day] bounds for a date column. The upper
     * bound is the last day's 23:59:59, not its bare date: SQLite stores
     * dates as "Y-m-d 00:00:00", which sorts after "Y-m-d" and would drop
     * the last day. Still a plain range, so MySQL can use the index.
     *
     * @return array{0: string, 1: string}
     */
    private static function dayRange(Carbon $start, Carbon $end): array
    {
        return [$start->toDateString(), $end->toDateString().' 23:59:59'];
    }

    /** Money actually taken today against POS bills (completed payments, by when they were paid). */
    private function todaysPayments(Carbon $day): Builder
    {
        return Payment::query()
            ->whereDate('paid_at', $day->toDateString())
            ->where('status', PaymentTransactionStatus::Completed->value)
            ->whereIn('invoice_id', Invoice::query()->select('id')->where('source', InvoiceSource::Kiosk->value));
    }

    /** @return list<array{method: string, label: string, amount: float, count: int}> */
    private function byMethod(Carbon $day): array
    {
        $rows = $this->todaysPayments($day)
            ->toBase()
            ->selectRaw('method, SUM(amount) as total, COUNT(*) as count')
            ->groupBy('method')
            ->get()
            ->keyBy('method');

        return collect(PaymentMethod::cases())->map(fn (PaymentMethod $method) => [
            'method' => $method->value,
            'label' => $method->label(),
            'amount' => (float) ($rows[$method->value]->total ?? 0),
            'count' => (int) ($rows[$method->value]->count ?? 0),
        ])->all();
    }

    /**
     * One row per day, oldest first, zero-filled — a quiet day is a real
     * data point on the chart, not a gap.
     *
     * @return list<array{date: string, sales: float, bills: int}>
     */
    private function daily(Carbon $from, Carbon $to): array
    {
        $rows = $this->sales()
            ->whereBetween('issue_date', self::dayRange($from, $to))
            ->toBase()
            ->selectRaw('issue_date, SUM(total) as sales, COUNT(*) as bills')
            ->groupBy('issue_date')
            ->get()
            ->keyBy(fn ($row) => Carbon::parse($row->issue_date)->toDateString());

        $series = [];
        for ($day = $from->copy(); $day->lte($to); $day->addDay()) {
            $key = $day->toDateString();
            $series[] = [
                'date' => $key,
                'sales' => (float) ($rows[$key]->sales ?? 0),
                'bills' => (int) ($rows[$key]->bills ?? 0),
            ];
        }

        return $series;
    }

    /**
     * Best sellers on the till this month. InvoiceItem has no branch column
     * of its own — whereHas('invoice') applies Invoice's branch scope.
     *
     * @return list<array{description: string, quantity: int, revenue: float}>
     */
    private function topItems(Carbon $from, Carbon $to): array
    {
        return InvoiceItem::query()
            ->whereHas('invoice', fn (Builder $q) => $q
                ->where('source', InvoiceSource::Kiosk->value)
                ->where('payment_status', '!=', InvoicePaymentStatus::Cancelled->value)
                ->whereBetween('issue_date', self::dayRange($from, $to)))
            ->toBase()
            ->selectRaw('description, SUM(quantity) as quantity, SUM(amount) as revenue')
            ->groupBy('description')
            ->orderByDesc('revenue')
            ->limit(6)
            ->get()
            ->map(fn ($row) => [
                'description' => $row->description,
                'quantity' => (int) $row->quantity,
                'revenue' => (float) $row->revenue,
            ])
            ->all();
    }

    /**
     * Today's bills per POS login (who rang them up).
     *
     * @return list<array{name: string, bills: int, sales: float}>
     */
    private function byCashier(Carbon $day): array
    {
        $rows = $this->sales()
            ->whereDate('issue_date', $day->toDateString())
            ->toBase()
            ->selectRaw('created_by, SUM(total) as sales, COUNT(*) as bills')
            ->groupBy('created_by')
            ->orderByDesc('sales')
            ->get();

        $names = User::query()->whereIn('id', $rows->pluck('created_by')->filter())->pluck('name', 'id');

        return $rows->map(fn ($row) => [
            'name' => $names[$row->created_by] ?? 'Unknown',
            'bills' => (int) $row->bills,
            'sales' => (float) $row->sales,
        ])->all();
    }

    /**
     * Today's till services per nail artist ("served by" on the bill), from
     * the bookings each POS bill completed.
     *
     * @return list<array{name: string, services: int, revenue: float}>
     */
    private function byStaff(Carbon $day): array
    {
        $rows = Booking::query()
            ->whereIn('invoice_id', $this->sales()->select('id')->whereDate('issue_date', $day->toDateString()))
            ->where('status', BookingStatus::Completed->value)
            ->toBase()
            ->selectRaw('staff_id, COUNT(*) as services, SUM(price) as revenue')
            ->groupBy('staff_id')
            ->orderByDesc('revenue')
            ->get();

        $names = Staff::query()->withTrashed()->whereIn('id', $rows->pluck('staff_id')->filter())->pluck('name', 'id');

        return $rows->map(fn ($row) => [
            'name' => $row->staff_id ? ($names[$row->staff_id] ?? 'Former staff') : 'Not recorded',
            'services' => (int) $row->services,
            'revenue' => (float) $row->revenue,
        ])->all();
    }

    /** @return array<string, int> today's bookings by status, plus 'total' */
    private function appointmentCounts(Carbon $day): array
    {
        $byStatus = Booking::query()
            ->whereDate('scheduled_at', $day->toDateString())
            ->toBase()
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return collect(BookingStatus::cases())
            ->mapWithKeys(fn (BookingStatus $status) => [$status->value => (int) ($byStatus[$status->value] ?? 0)])
            ->put('total', (int) $byStatus->sum())
            ->all();
    }

    /** The rest of today's appointments the till still has to serve. */
    private function upcoming(): array
    {
        return Booking::query()
            ->whereBetween('scheduled_at', [now(), Carbon::today()->endOfDay()])
            ->whereIn('status', [BookingStatus::Pending->value, BookingStatus::Approved->value])
            ->with(['customer:id,uuid,name,phone', 'service:id,uuid,name', 'staff:id,uuid,name'])
            ->orderBy('scheduled_at')
            ->limit(6)
            ->get()
            ->map(fn (Booking $booking) => [
                'uuid' => $booking->uuid,
                'scheduled_at' => $booking->scheduled_at,
                'status' => $booking->status->value,
                'customer' => $booking->customer?->name,
                'phone' => $booking->customer?->phone,
                'service' => $booking->service?->name,
                'staff' => $booking->staff?->name,
            ])
            ->all();
    }

    private function recentSales(): array
    {
        return Invoice::query()
            ->where('source', InvoiceSource::Kiosk->value)
            ->with(['customer:id,uuid,name', 'createdBy:id,name'])
            ->latest()
            ->limit(8)
            ->get()
            ->map(fn (Invoice $invoice) => [
                'uuid' => $invoice->uuid,
                'invoice_number' => $invoice->invoice_number,
                'customer' => $invoice->customer?->name,
                'cashier' => $invoice->createdBy?->name,
                'total' => (float) $invoice->total,
                'payment_status' => $invoice->payment_status->value,
                'payment_method' => $invoice->payment_method,
                'is_voided' => $invoice->payment_status === InvoicePaymentStatus::Cancelled,
                'created_at' => $invoice->created_at,
            ])
            ->all();
    }
}
