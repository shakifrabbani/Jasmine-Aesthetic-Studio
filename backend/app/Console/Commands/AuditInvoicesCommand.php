<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Enums\BookingStatus;
use App\Enums\InvoicePaymentStatus;
use App\Enums\InvoiceSource;
use App\Enums\PaymentStatus;
use App\Enums\PaymentTransactionStatus;
use App\Models\Branch;
use Illuminate\Console\Command;
use Illuminate\Database\Query\Builder;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * A read-only reconciliation of the books: every check below is a SELECT,
 * and the command never writes, repairs or deletes anything. It answers
 * "do the invoices, their lines, their payments, their appointments and
 * their branch all agree?" — the report to read before any data repair is
 * even considered.
 *
 *   php artisan invoices:audit                every branch
 *   php artisan invoices:audit --branch=MAIN  one branch
 *   php artisan invoices:audit --json         machine-readable
 *
 * Exits 0 when the books reconcile and 1 when any check finds rows, so it
 * can run on a schedule or before a deploy.
 */
class AuditInvoicesCommand extends Command
{
    /** Rounding tolerance for comparing stored 2-decimal amounts. */
    private const string CENT = '0.005';

    /** Two identical till bills this close together look like one sale rung up twice. */
    private const int DOUBLE_SUBMIT_SECONDS = 120;

    protected $signature = 'invoices:audit
        {--branch= : Only this branch (code or uuid)}
        {--json : Print the findings as JSON}';

    protected $description = 'Read-only check that invoices, lines, payments, appointments and branches reconcile';

    public function handle(): int
    {
        $branchId = null;

        if ($key = $this->option('branch')) {
            $branch = Branch::query()->withTrashed()->where('code', $key)->orWhere('uuid', $key)->first();
            if (! $branch) {
                $this->error("No branch with code or uuid \"{$key}\".");

                return self::FAILURE;
            }
            $branchId = (int) $branch->getKey();
        }

        $findings = [];
        foreach ($this->checks($branchId) as [$severity, $label, $refs]) {
            $refs = collect($refs)->unique()->values();
            $findings[] = [
                'severity' => $severity,
                'check' => $label,
                'rows' => $refs->count(),
                'examples' => $refs->take(8)->all(),
            ];
        }

        $problems = collect($findings)->where('rows', '>', 0);

        if ($this->option('json')) {
            $this->line((string) json_encode(['reconciled' => $problems->isEmpty(), 'findings' => $findings], JSON_PRETTY_PRINT));
        } else {
            $this->table(['Severity', 'Check', 'Rows', 'Examples'], array_map(fn (array $f) => [
                $f['severity'], $f['check'], $f['rows'], implode(', ', $f['examples']),
            ], $findings));

            $problems->isEmpty()
                ? $this->info('The books reconcile — no discrepancies found. Nothing was changed.')
                : $this->warn($problems->count().' check(s) found discrepancies. This report is read-only — nothing was changed.');
        }

        return $problems->isEmpty() ? self::SUCCESS : self::FAILURE;
    }

    /**
     * @return iterable<int, array{0: string, 1: string, 2: iterable<int, string>}>
     */
    private function checks(?int $branchId): iterable
    {
        $cancelled = InvoicePaymentStatus::Cancelled->value;
        $completed = PaymentTransactionStatus::Completed->value;
        $cent = self::CENT;

        // ---- Branch ownership ------------------------------------------------
        yield ['critical', 'Invoices with no branch', $this->invoices($branchId, withTrashed: true)->whereNull('i.branch_id')->pluck('i.invoice_number')];

        yield ['critical', 'Payments filed under a different branch from their invoice', $this->invoices($branchId, withTrashed: true)
            ->join('payments as p', 'p.invoice_id', '=', 'i.id')
            ->where(fn (Builder $q) => $q->whereNull('p.branch_id')->orWhereColumn('p.branch_id', '<>', 'i.branch_id'))
            ->pluck('i.invoice_number')];

        yield ['critical', 'Appointments filed under a different branch from their invoice', $this->billedBookings($branchId)
            ->where(fn (Builder $q) => $q->whereNull('b.branch_id')->orWhereColumn('b.branch_id', '<>', 'i.branch_id'))
            ->pluck('i.invoice_number')];

        yield ['high', 'Payments recorded for a different customer than their invoice', $this->invoices($branchId, withTrashed: true)
            ->join('payments as p', 'p.invoice_id', '=', 'i.id')
            ->whereColumn('p.customer_id', '<>', 'i.customer_id')
            ->pluck('i.invoice_number')];

        yield ['low', 'Invoice numbers that do not carry their branch code', $this->invoices($branchId, withTrashed: true)
            ->join('branches as br', 'br.id', '=', 'i.branch_id')
            ->get(['i.invoice_number', 'br.code'])
            ->reject(fn ($row) => str_starts_with((string) $row->invoice_number, $row->code.'-'))
            ->pluck('invoice_number')];

        // ---- Totals ----------------------------------------------------------
        $lines = DB::table('invoice_items')->selectRaw('invoice_id, SUM(amount) as lines_total')->groupBy('invoice_id');

        yield ['high', 'Invoices with no line items', $this->invoices($branchId)
            ->leftJoinSub($lines, 'l', 'l.invoice_id', '=', 'i.id')->whereNull('l.invoice_id')->pluck('i.invoice_number')];

        yield ['high', 'Subtotal differs from the sum of the line items', $this->invoices($branchId)
            ->joinSub($lines, 'l', 'l.invoice_id', '=', 'i.id')
            ->whereRaw("ABS(i.subtotal - l.lines_total) > {$cent}")->pluck('i.invoice_number')];

        yield ['high', 'Total differs from subtotal - discount + tax', $this->invoices($branchId)
            ->whereRaw("ABS(i.total - (i.subtotal - i.discount_amount + i.tax_amount)) > {$cent}")->pluck('i.invoice_number')];

        yield ['high', 'Line amount differs from quantity x unit price', $this->invoices($branchId)
            ->join('invoice_items as it', 'it.invoice_id', '=', 'i.id')
            ->whereRaw("ABS(it.amount - (it.quantity * it.unit_price)) > {$cent}")->pluck('i.invoice_number')];

        // ---- Payments and balances ------------------------------------------
        $paid = DB::table('payments')->whereNull('deleted_at')->where('status', $completed)
            ->selectRaw('invoice_id, SUM(amount) as paid')->groupBy('invoice_id');
        $withPaid = fn (): Builder => $this->invoices($branchId)->leftJoinSub($paid, 'p', 'p.invoice_id', '=', 'i.id');

        yield ['high', 'Paid amount differs from the sum of completed payments', $withPaid()
            ->where('i.payment_status', '<>', $cancelled)
            ->whereRaw("ABS(i.paid_amount - COALESCE(p.paid, 0)) > {$cent}")->pluck('i.invoice_number')];

        yield ['high', 'Paid more than the invoice total', $withPaid()
            ->where('i.payment_status', '<>', $cancelled)
            ->whereRaw("COALESCE(p.paid, 0) > i.total + {$cent}")->pluck('i.invoice_number')];

        yield ['high', 'Payment status disagrees with what has been paid', $withPaid()
            ->where(fn (Builder $q) => $q
                ->where(fn (Builder $w) => $w->where('i.payment_status', InvoicePaymentStatus::Paid->value)->whereRaw("COALESCE(p.paid, 0) + {$cent} < i.total"))
                ->orWhere(fn (Builder $w) => $w->whereIn('i.payment_status', [InvoicePaymentStatus::Unpaid->value, InvoicePaymentStatus::Refunded->value])->whereRaw("COALESCE(p.paid, 0) > {$cent}"))
                ->orWhere(fn (Builder $w) => $w->where('i.payment_status', InvoicePaymentStatus::PartiallyPaid->value)
                    ->where(fn (Builder $x) => $x->whereRaw("COALESCE(p.paid, 0) <= {$cent}")->orWhereRaw("COALESCE(p.paid, 0) + {$cent} >= i.total"))))
            ->pluck('i.invoice_number')];

        yield ['high', 'Voided invoices that still hold completed payments', $withPaid()
            ->where('i.payment_status', $cancelled)->whereRaw("COALESCE(p.paid, 0) > {$cent}")->pluck('i.invoice_number')];

        yield ['high', 'Deleted invoices that still hold completed payments', $this->invoices($branchId, withTrashed: true)
            ->whereNotNull('i.deleted_at')
            ->joinSub($paid, 'p', 'p.invoice_id', '=', 'i.id')->whereRaw("p.paid > {$cent}")->pluck('i.invoice_number')];

        // ---- Appointments ----------------------------------------------------
        yield ['medium', 'Appointments whose paid/unpaid flag disagrees with their invoice', $this->billedBookings($branchId)
            ->whereNull('i.deleted_at')
            ->where(fn (Builder $q) => $q
                ->where(fn (Builder $w) => $w->where('i.payment_status', InvoicePaymentStatus::Paid->value)->where('b.payment_status', '<>', PaymentStatus::Paid->value))
                ->orWhere(fn (Builder $w) => $w->where('i.payment_status', '<>', InvoicePaymentStatus::Paid->value)->where('b.payment_status', PaymentStatus::Paid->value)))
            ->pluck('b.reference')];

        yield ['medium', 'Completed appointments that were never billed', DB::table('bookings as b')
            ->whereNull('b.deleted_at')
            ->where('b.status', BookingStatus::Completed->value)
            ->when($branchId, fn (Builder $q) => $q->where('b.branch_id', $branchId))
            ->whereNull('b.invoice_id')
            ->whereNotExists(fn (Builder $q) => $q->from('invoices as i')->whereNull('i.deleted_at')->whereColumn('i.booking_id', 'b.id'))
            ->pluck('b.reference')];

        yield ['medium', 'Possible duplicate till sales (same branch, customer and total within '.self::DOUBLE_SUBMIT_SECONDS.'s)', $this->possibleDoubleSubmits($branchId)];
    }

    /** Invoices (aliased `i`), optionally limited to one branch; live rows only unless told otherwise. */
    private function invoices(?int $branchId, bool $withTrashed = false): Builder
    {
        return DB::table('invoices as i')
            ->when(! $withTrashed, fn (Builder $q) => $q->whereNull('i.deleted_at'))
            ->when($branchId, fn (Builder $q) => $q->where('i.branch_id', $branchId));
    }

    /** Every live booking (`b`) joined to the invoice (`i`) that billed it, by either link. */
    private function billedBookings(?int $branchId): Builder
    {
        return DB::table('bookings as b')
            ->join('invoices as i', fn (JoinClause $join) => $join->on('i.id', '=', 'b.invoice_id')->orOn('i.booking_id', '=', 'b.id'))
            ->whereNull('b.deleted_at')
            ->when($branchId, fn (Builder $q) => $q->where('i.branch_id', $branchId));
    }

    /** @return list<string> */
    private function possibleDoubleSubmits(?int $branchId): array
    {
        $suspects = [];
        $previous = null;

        $rows = $this->invoices($branchId)
            ->where('i.source', InvoiceSource::Kiosk->value)
            ->where('i.payment_status', '<>', InvoicePaymentStatus::Cancelled->value)
            ->orderBy('i.branch_id')->orderBy('i.customer_id')->orderBy('i.total')->orderBy('i.created_at')
            ->get(['i.invoice_number', 'i.branch_id', 'i.customer_id', 'i.total', 'i.created_at']);

        foreach ($rows as $row) {
            if ($previous
                && $previous->branch_id === $row->branch_id
                && $previous->customer_id === $row->customer_id
                && (float) $previous->total === (float) $row->total
                && abs(Carbon::parse($row->created_at)->diffInSeconds(Carbon::parse($previous->created_at))) <= self::DOUBLE_SUBMIT_SECONDS) {
                $suspects[] = "{$previous->invoice_number} / {$row->invoice_number}";
            }
            $previous = $row;
        }

        return $suspects;
    }
}
