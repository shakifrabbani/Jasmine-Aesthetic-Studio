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

        $revenue = $may('billing') ? $this->received($start, $end) : null;

        return [
            'cards' => [
                'patients' => $may('patients') ? [
                    'value' => Patient::query()->count(),
                    'trend' => $this->trend(Patient::query()->whereBetween('created_at', [$start, $end])->count(), Patient::query()->whereBetween('created_at', [$previousStart, $previousEnd])->count()),
                ] : null,
                'appointments' => $may('appointments') ? [
                    'value' => Appointment::query()->whereDate('scheduled_at', $today)->whereNot('status', 'cancelled')->count(),
                    'trend' => $this->trend(
                        Appointment::query()->whereDate('scheduled_at', $today)->whereNot('status', 'cancelled')->count(),
                        Appointment::query()->whereDate('scheduled_at', $today->copy()->subWeek())->whereNot('status', 'cancelled')->count(),
                    ),
                ] : null,
                'consultations' => $may('consultations') ? [
                    'value' => Consultation::query()->where('status', 'completed')->whereBetween('consulted_at', [$start, $end])->count(),
                    'trend' => $this->trend(
                        Consultation::query()->where('status', 'completed')->whereBetween('consulted_at', [$start, $end])->count(),
                        Consultation::query()->where('status', 'completed')->whereBetween('consulted_at', [$previousStart, $previousEnd])->count(),
                    ),
                ] : null,
                'revenue_today' => $may('billing') ? [
                    'value' => $this->received($today->copy(), $today->copy()->endOfDay()),
                    'trend' => $this->trend($this->received($today->copy(), $today->copy()->endOfDay()), $this->received($today->copy()->subWeek(), $today->copy()->subWeek()->endOfDay())),
                ] : null,
                'packages' => $may('packages') ? ['value' => $this->activePackages(), 'trend' => null] : null,
                'low_stock' => $may('products') ? ['value' => Product::query()->where('status', 'active')->whereColumn('stock_quantity', '<=', 'low_stock_threshold')->count(), 'trend' => null] : null,
            ],
            'revenue' => $may('billing') ? [
                'total' => $revenue,
                'trend' => $this->trend($revenue, $this->received($previousStart, $previousEnd)),
                'series' => $this->daily($start, $end->copy()->min($today->copy()->endOfDay())),
            ] : null,
            'appointment_stats' => $may('appointments') ? $this->appointmentStats($start, $end) : null,
            'upcoming' => $may('appointments') ? Appointment::query()->with(['patient', 'treatment', 'staff'])
                ->where('scheduled_at', '>=', now())->whereIn('status', ['pending', 'confirmed'])
                ->orderBy('scheduled_at')->limit(5)->get()->map(fn (Appointment $a) => $a->toApi($user)) : null,
            'popular' => $may('treatments') ? $this->popularTreatments($start, $end) : null,
            'follow_ups_due' => $may('follow-ups') ? FollowUp::query()->where('status', 'pending')->whereDate('due_on', '<=', $today)->count() : null,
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
            'outstanding' => round((float) (clone $invoices)->sum('total') - (float) (clone $invoices)->sum('paid_amount'), 2),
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

    private function activePackages(): int
    {
        return PatientPackage::query()->where('status', 'active')
            ->where(fn ($q) => $q->whereNull('expires_on')->orWhereDate('expires_on', '>=', today()))->count();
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
