<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\InvoicePaymentStatus;
use App\Enums\InvoiceSource;
use App\Models\Invoice;
use App\Services\Interfaces\KioskServiceInterface;
use Illuminate\Support\Carbon;

/**
 * "Sales" here means invoice totals, not the Finance Dashboard's completed-
 * booking revenue — the Kiosk App section is showing what the till actually
 * rang up, paid or not, so admin can see and clear the day's unpaid bills.
 */
final class KioskService implements KioskServiceInterface
{
    public function stats(): array
    {
        $today = Carbon::today();
        $base = fn () => Invoice::query()
            ->where('source', InvoiceSource::Kiosk->value)
            ->where('payment_status', '!=', InvoicePaymentStatus::Cancelled->value);

        return [
            'today_sales' => $this->salesBetween($today->copy()->startOfDay(), $today->copy()->endOfDay()),
            'week_sales' => $this->salesBetween($today->copy()->startOfWeek(), $today->copy()->endOfWeek()),
            'month_sales' => $this->salesBetween($today->copy()->startOfMonth(), $today->copy()->endOfMonth()),
            'total_sales' => (float) $base()->sum('total'),
            'collected' => (float) $base()->sum('paid_amount'),
            'outstanding' => (float) $base()
                ->whereIn('payment_status', [InvoicePaymentStatus::Unpaid->value, InvoicePaymentStatus::PartiallyPaid->value])
                ->selectRaw('SUM(total - paid_amount) as outstanding')
                ->value('outstanding') ?? 0.0,
            'unpaid_count' => $base()
                ->whereIn('payment_status', [InvoicePaymentStatus::Unpaid->value, InvoicePaymentStatus::PartiallyPaid->value])
                ->count(),
        ];
    }

    private function salesBetween(Carbon $start, Carbon $end): float
    {
        return (float) Invoice::query()
            ->where('source', InvoiceSource::Kiosk->value)
            ->where('payment_status', '!=', InvoicePaymentStatus::Cancelled->value)
            ->whereBetween('issue_date', [$start->toDateString(), $end->toDateString()])
            ->sum('total');
    }
}
