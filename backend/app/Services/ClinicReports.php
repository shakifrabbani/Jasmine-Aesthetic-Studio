<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Clinic\Appointment;
use App\Models\Clinic\Consultation;
use App\Models\Clinic\Expense;
use App\Models\Clinic\FollowUp;
use App\Models\Clinic\Invoice;
use App\Models\Clinic\Patient;
use App\Models\Clinic\PatientPackage;
use App\Models\Clinic\Payment;
use App\Models\Clinic\PrescriptionItem;
use App\Models\Clinic\Product;
use App\Models\Clinic\TreatmentSession;
use App\Models\User;
use App\Support\ClinicAccess;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** The clinic's figures. Money is what was received: payments less refunds. */
final class ClinicReports
{
    /** @return array<string, mixed> sections this account may not see are null */
    public function dashboard(User $user, string $range): array
    {
        $may = fn (string $module): bool => ClinicAccess::can($user, $module);
        $today = today();
        $start = $range === 'week' ? $today->copy()->startOfWeek() : $today->copy()->startOfMonth();
        $end = $range === 'week' ? $today->copy()->endOfWeek() : $today->copy()->endOfMonth();
        // Compared with the same stretch of the period before, so a part-month isn't set against a whole one.
        $elapsed = (int) $start->diffInDays($today) + 1;
        $previousStart = $range === 'week' ? $start->copy()->subWeek() : $start->copy()->subMonthNoOverflow();
        $previousEnd = $previousStart->copy()->addDays($elapsed - 1)->endOfDay();
        if ($range === 'month') {
            $previousEnd = $previousEnd->min($previousStart->copy()->endOfMonth());
        }

        // Every count and sum below arrives in one query: each is a scalar
        // subquery of the same SELECT. A dashboard of separate queries waits
        // on the database once per figure, which a remote database makes slow.
        $sum = "coalesce(sum(case when kind = 'refund' then -amount else amount end), 0)";
        $paid = fn (Carbon $from, Carbon $to) => Payment::query()->whereBetween('paid_at', [$from, $to])->selectRaw($sum);
        $count = fn ($query) => $query->selectRaw('count(*)');
        $figures = array_filter([
            'patients' => $may('patients') ? $count(Patient::query()) : null,
            'patients_now' => $may('patients') ? $count(Patient::query()->whereBetween('created_at', [$start, $end])) : null,
            'patients_before' => $may('patients') ? $count(Patient::query()->whereBetween('created_at', [$previousStart, $previousEnd])) : null,
            'appointments_today' => $may('appointments') ? $count(Appointment::query()->whereDate('scheduled_at', $today)->whereNot('status', 'cancelled')) : null,
            'appointments_week_ago' => $may('appointments') ? $count(Appointment::query()->whereDate('scheduled_at', $today->copy()->subWeek())->whereNot('status', 'cancelled')) : null,
            'consultations_now' => $may('consultations') ? $count(Consultation::query()->where('status', 'completed')->whereBetween('consulted_at', [$start, $end])) : null,
            'consultations_before' => $may('consultations') ? $count(Consultation::query()->where('status', 'completed')->whereBetween('consulted_at', [$previousStart, $previousEnd])) : null,
            'revenue_today' => $may('billing') ? $paid($today->copy(), $today->copy()->endOfDay()) : null,
            'revenue_week_ago' => $may('billing') ? $paid($today->copy()->subWeek(), $today->copy()->subWeek()->endOfDay()) : null,
            'revenue_now' => $may('billing') ? $paid($start, $end) : null,
            'revenue_before' => $may('billing') ? $paid($previousStart, $previousEnd) : null,
            'packages' => $may('packages') ? $count($this->activePackagesQuery()) : null,
            'low_stock' => $may('products') ? $count(Product::query()->where('status', 'active')->whereColumn('stock_quantity', '<=', 'low_stock_threshold')) : null,
            'follow_ups' => $may('follow-ups') ? $count(FollowUp::query()->where('status', 'pending')->whereDate('due_on', '<=', $today)) : null,
        ]);
        if ($may('appointments')) {
            foreach (Appointment::STATUSES as $status) {
                $figures["status_{$status}"] = $count(Appointment::query()->whereBetween('scheduled_at', [$start, $end])->where('status', $status));
            }
        }
        $row = [];
        if ($figures !== []) {
            $query = DB::query();
            foreach ($figures as $alias => $subquery) {
                $query->selectSub($subquery, $alias);
            }
            $row = (array) $query->first();
        }
        $n = fn (string $key): int => (int) ($row[$key] ?? 0);
        $money = fn (string $key): float => round((float) ($row[$key] ?? 0), 2);
        $byStatus = collect(Appointment::STATUSES)->mapWithKeys(fn (string $s) => [$s => $n("status_{$s}")]);

        return [
            'cards' => [
                'patients' => $may('patients') ? ['value' => $n('patients'), 'trend' => $this->trend($n('patients_now'), $n('patients_before'))] : null,
                'appointments' => $may('appointments') ? ['value' => $n('appointments_today'), 'trend' => $this->trend($n('appointments_today'), $n('appointments_week_ago'))] : null,
                'consultations' => $may('consultations') ? ['value' => $n('consultations_now'), 'trend' => $this->trend($n('consultations_now'), $n('consultations_before'))] : null,
                'revenue_today' => $may('billing') ? ['value' => $money('revenue_today'), 'trend' => $this->trend($money('revenue_today'), $money('revenue_week_ago'))] : null,
                'packages' => $may('packages') ? ['value' => $n('packages'), 'trend' => null] : null,
                'low_stock' => $may('products') ? ['value' => $n('low_stock'), 'trend' => null] : null,
            ],
            'revenue' => $may('billing') ? [
                'total' => $money('revenue_now'),
                'trend' => $this->trend($money('revenue_now'), $money('revenue_before')),
                'series' => $this->daily($start, $end->copy()->min($today->copy()->endOfDay())),
            ] : null,
            'appointment_stats' => $may('appointments') ? ['total' => (int) $byStatus->sum(), 'by_status' => $byStatus] : null,
            'upcoming' => $may('appointments') ? Appointment::query()->with(['patient', 'treatment', 'staff'])
                ->where('scheduled_at', '>=', now())->whereIn('status', ['pending', 'confirmed'])
                ->orderBy('scheduled_at')->limit(5)->get()->map(fn (Appointment $a) => $a->toApi($user)) : null,
            'popular' => $may('treatments') ? $this->popularTreatments($start, $end) : null,
            'follow_ups_due' => $may('follow-ups') ? $n('follow_ups') : null,
            'activity' => $this->activity($user),
            'range' => ['from' => $start->toDateString(), 'to' => $end->toDateString()],
        ];
    }

    /** @return array<string, mixed> */
    public function summary(Carbon $from, Carbon $to): array
    {
        $revenue = $this->received($from, $to);
        $expenses = (float) Expense::query()->whereDate('spent_on', '>=', $from)->whereDate('spent_on', '<=', $to)->sum('amount');
        $invoices = Invoice::query()->whereNot('status', 'void')->whereBetween('issued_at', [$from, $to]);

        return [
            'revenue' => $revenue,
            'expenses' => round($expenses, 2),
            'net' => round($revenue - $expenses, 2),
            'billed' => round((float) (clone $invoices)->sum('total'), 2),
            'outstanding' => round((float) (clone $invoices)->sum('total') - (float) (clone $invoices)->sum('returned_amount') - (float) (clone $invoices)->sum('paid_amount'), 2),
            'invoices' => (clone $invoices)->count(),
            'new_patients' => Patient::query()->whereBetween('created_at', [$from, $to])->count(),
            'appointments' => $this->appointmentStats($from, $to),
            'consultations' => Consultation::query()->whereBetween('consulted_at', [$from, $to])->count(),
            'sessions' => TreatmentSession::query()->where('status', 'completed')->whereBetween('performed_at', [$from, $to])->count(),
            'series' => $this->daily($from, $to),
            'by_method' => Payment::query()->whereBetween('paid_at', [$from, $to])
                ->selectRaw("method, sum(case when kind = 'refund' then -amount else amount end) as total")->groupBy('method')->pluck('total', 'method')->map(fn ($v) => round((float) $v, 2)),
            'by_kind' => DB::table('clinic_invoice_items as i')->join('clinic_invoices as v', 'v.id', '=', 'i.invoice_id')
                ->whereNot('v.status', 'void')->whereNull('v.deleted_at')->whereBetween('v.issued_at', [$from, $to])
                ->groupBy('i.kind')->selectRaw('i.kind, sum(i.amount) as total, sum(i.quantity) as quantity')->get(),
            'top_treatments' => $this->popularTreatments($from, $to),
            'stock' => $this->stock($from, $to),
        ];
    }

    /**
     * The medicine and product accounts: what was sold over the dates and what
     * it cost (each sale's cost price at the time), what was bought in, what
     * the shelf holds now, and how much of what the doctors prescribed was given.
     */
    private function stock(Carbon $from, Carbon $to): array
    {
        $sold = DB::table('clinic_invoice_items as i')->join('clinic_invoices as v', 'v.id', '=', 'i.invoice_id')
            ->join('clinic_products as p', 'p.id', '=', 'i.product_id')
            ->where('i.kind', 'product')->whereNot('v.status', 'void')->whereNull('v.deleted_at')->whereBetween('v.issued_at', [$from, $to]);

        $byType = (clone $sold)->groupBy('p.type')
            ->selectRaw('p.type, sum(i.amount) as sales, sum(i.quantity) as quantity, sum(case when i.unit_cost is null then 0 else i.unit_cost * i.quantity end) as cost, sum(case when i.unit_cost is null then i.amount else 0 end) as uncosted')
            ->get()->keyBy('type');
        $sales = fn (string $type) => [
            'sales' => round((float) ($byType[$type]->sales ?? 0), 2),
            'quantity' => (int) ($byType[$type]->quantity ?? 0),
            'cost' => round((float) ($byType[$type]->cost ?? 0), 2),
            // Margin on the sales whose cost is known; `uncosted` is sales of items with no cost price entered.
            'margin' => round((float) ($byType[$type]->sales ?? 0) - (float) ($byType[$type]->uncosted ?? 0) - (float) ($byType[$type]->cost ?? 0), 2),
            'uncosted' => round((float) ($byType[$type]->uncosted ?? 0), 2),
        ];

        $top = (clone $sold)->groupBy('i.product_id', 'p.name', 'p.type')
            ->selectRaw('p.name, p.type, sum(i.quantity) as quantity, sum(i.amount) as sales')
            ->orderByDesc('quantity')->limit(5)->get()
            ->map(fn ($row) => ['name' => $row->name, 'type' => $row->type, 'quantity' => (int) $row->quantity, 'sales' => round((float) $row->sales, 2)])->all();

        // Bought in: purchase invoices, and restocks entered by hand with a price.
        $restocks = DB::table('clinic_stock_movements')->where('type', 'restock')->whereBetween('created_at', [$from, $to]);
        $invoices = DB::table('clinic_purchases')->whereNull('deleted_at')->whereBetween('purchased_on', [$from->toDateString(), $to->toDateString()]);
        $batches = DB::table('clinic_batches as b')->join('clinic_products as p', 'p.id', '=', 'b.product_id')->whereNull('p.deleted_at')->where('p.status', 'active')->where('b.quantity', '>', 0);

        $shelf = Product::query()->where('status', 'active');
        $today = today()->toDateString();
        $soon = today()->addDays(Product::EXPIRY_WARNING_DAYS)->toDateString();

        $prescribed = PrescriptionItem::query()->whereHas('consultation', fn ($q) => $q->whereBetween('consulted_at', [$from, $to]));

        return [
            'medicines' => $sales('pharmacy'),
            'products' => $sales('product'),
            'top' => $top,
            'purchases' => [
                'quantity' => (int) (clone $restocks)->sum('change') + (int) DB::table('clinic_purchase_items')->whereIn('purchase_id', (clone $invoices)->select('id'))->sum('base_quantity'),
                // Restocks count towards the amount only when entered with a purchase price.
                'amount' => round((float) (clone $restocks)->whereNotNull('unit_cost')->selectRaw('coalesce(sum(`change` * unit_cost), 0) as total')->value('total') + (float) (clone $invoices)->sum('total'), 2),
                'invoices' => (clone $invoices)->count(),
            ],
            'on_hand' => [
                'items' => (clone $shelf)->where('stock_quantity', '>', 0)->count(),
                'units' => (int) (clone $shelf)->sum('stock_quantity'),
                // Each batch at what it cost; good stock at today's price.
                'value_at_cost' => round((float) (clone $batches)->selectRaw('coalesce(sum(b.quantity * coalesce(b.cost_per_base, p.cost_price, 0)), 0) as total')->value('total'), 2),
                'value_at_price' => round((float) (clone $batches)->where(fn ($q) => $q->whereNull('b.expires_on')->orWhereDate('b.expires_on', '>=', $today))->selectRaw('coalesce(sum(b.quantity * p.price), 0) as total')->value('total'), 2),
                'low' => (clone $shelf)->whereColumn('stock_quantity', '<=', 'low_stock_threshold')->count(),
                'expired' => (clone $batches)->whereDate('b.expires_on', '<', $today)->distinct()->count('b.product_id'),
                'expiring_soon' => (clone $batches)->whereDate('b.expires_on', '>=', $today)->whereDate('b.expires_on', '<=', $soon)->distinct()->count('b.product_id'),
            ],
            'prescriptions' => [
                'medicines' => (clone $prescribed)->count(),
                'given_in_full' => (clone $prescribed)->whereColumn('dispensed_quantity', '>=', 'quantity')->count(),
                // The clinic's own medicines prescribed but not yet (all) given.
                'still_due' => (clone $prescribed)->whereNotNull('product_id')->whereColumn('dispensed_quantity', '<', 'quantity')->count(),
            ],
        ];
    }

    private function received(Carbon $from, Carbon $to): float
    {
        return round((float) Payment::query()->whereBetween('paid_at', [$from, $to])
            ->selectRaw("coalesce(sum(case when kind = 'refund' then -amount else amount end), 0) as total")->value('total'), 2);
    }

    /** One point per day, including the days nothing was received. */
    private function daily(Carbon $from, Carbon $to): array
    {
        $byDay = Payment::query()->whereBetween('paid_at', [$from, $to])
            ->selectRaw("date(paid_at) as day, sum(case when kind = 'refund' then -amount else amount end) as total")
            ->groupBy('day')->pluck('total', 'day');

        $series = [];
        for ($day = $from->copy()->startOfDay(); $day->lte($to) && count($series) < 400; $day->addDay()) {
            $series[] = ['date' => $day->toDateString(), 'label' => $day->format('j M'), 'amount' => round((float) ($byDay[$day->toDateString()] ?? 0), 2)];
        }

        return $series;
    }

    private function appointmentStats(Carbon $from, Carbon $to): array
    {
        $counts = Appointment::query()->whereBetween('scheduled_at', [$from, $to])->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status');

        return ['total' => (int) $counts->sum(), 'by_status' => collect(Appointment::STATUSES)->mapWithKeys(fn (string $s) => [$s => (int) ($counts[$s] ?? 0)])];
    }

    private function activePackagesQuery()
    {
        return PatientPackage::query()->where('status', 'active')
            ->where(fn ($q) => $q->whereNull('expires_on')->orWhereDate('expires_on', '>=', today()));
    }

    /** By what was billed and what was done, whichever the clinic records. */
    private function popularTreatments(Carbon $from, Carbon $to): array
    {
        $billed = DB::table('clinic_invoice_items as i')->join('clinic_invoices as v', 'v.id', '=', 'i.invoice_id')
            ->where('i.kind', 'treatment')->whereNot('v.status', 'void')->whereNull('v.deleted_at')->whereBetween('v.issued_at', [$from, $to])
            ->groupBy('i.treatment_id')->selectRaw('i.treatment_id, sum(i.quantity) as total')->pluck('total', 'treatment_id');
        $done = TreatmentSession::query()->where('status', 'completed')->whereNotNull('patient_package_id')->whereBetween('performed_at', [$from, $to])
            ->groupBy('treatment_id')->selectRaw('treatment_id, count(*) as total')->pluck('total', 'treatment_id');

        $totals = [];
        foreach ([$billed, $done] as $source) {
            foreach ($source as $id => $count) {
                if ($id) {
                    $totals[$id] = ($totals[$id] ?? 0) + (int) $count;
                }
            }
        }
        if ($totals === []) {
            return [];
        }
        arsort($totals);
        $sum = array_sum($totals);
        $treatments = \App\Models\Clinic\Treatment::withTrashed()->whereKey(array_keys(array_slice($totals, 0, 4, true)))->get()->keyBy('id');

        return collect(array_slice($totals, 0, 4, true))->map(fn (int $count, int $id) => [
            'name' => $treatments[$id]->name, 'image_url' => $treatments[$id]->toApi(null)['image_url'], 'count' => $count, 'share' => (int) round($count / $sum * 100),
        ])->values()->all();
    }

    private function activity(User $user): array
    {
        return DB::table('clinic_audit_logs')->whereIn('module', array_keys(ClinicAccess::permissions($user)))
            ->orderByDesc('id')->limit(6)->get(['action', 'module', 'description', 'created_at'])
            ->map(fn ($row) => [...(array) $row, 'created_at' => Carbon::parse($row->created_at)->toIso8601String()])->all();
    }

    /** Percentage change, or null when there is nothing to compare with. */
    private function trend(float|int $now, float|int $before): ?int
    {
        return $before > 0 ? (int) round(($now - $before) / $before * 100) : null;
    }
}
