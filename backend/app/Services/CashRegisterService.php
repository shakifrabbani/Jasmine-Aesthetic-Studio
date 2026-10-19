<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\CashMovementType;
use App\Enums\CashSessionStatus;
use App\Enums\ExpenseCategory;
use App\Enums\InvoicePaymentStatus;
use App\Enums\PaymentMethod;
use App\Models\CashMovement;
use App\Models\CashSession;
use App\Models\CashSessionEvent;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\PosCounter;
use App\Models\User;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\CashRegisterServiceInterface;
use App\Support\BranchContext;
use App\Support\DatabaseConflicts;
use App\Support\Money;
use App\Support\RecordedAt;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * A counter's drawer is accounted for by where money physically moved:
 *
 *   expected cash = opening cash
 *                 + cash collected in this session (sales and earlier bills alike)
 *                 + cash put in
 *                 − cash refunded from this drawer
 *                 − cash taken out (incl. petty-cash expenses)
 *
 * A payment belongs to the session it was collected in (payments.
 * cash_session_id), never to the day its bill was raised; a refund to the
 * session it was paid out of (payments.refund_cash_session_id). Card, bank
 * and online money is reported per method but never counted as drawer cash.
 */
final class CashRegisterService implements CashRegisterServiceInterface
{
    public function __construct(
        private readonly BranchContext $branchContext,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function counterForDevice(string $deviceId, ?string $name = null): PosCounter
    {
        $branchId = $this->branchContext->id();

        return DatabaseConflicts::retry(function () use ($deviceId, $name, $branchId): PosCounter {
            /** @var PosCounter|null $counter */
            $counter = PosCounter::query()->where('device_id', $deviceId)->first();

            if (! $counter) {
                $count = PosCounter::query()->count();
                $counter = PosCounter::query()->create([
                    'branch_id' => $branchId,
                    'device_id' => $deviceId,
                    'name' => $name ?: 'Counter '.($count + 1),
                ]);
            } elseif ($name && $name !== $counter->name) {
                $counter->update(['name' => $name]);
            }

            if (! $counter->is_active) {
                throw ValidationException::withMessages(['device_id' => ["{$counter->name} has been switched off by an admin."]]);
            }

            $counter->forceFill(['last_seen_at' => Carbon::now()])->save();

            return $counter;
        });
    }

    public function currentSession(PosCounter $counter): ?CashSession
    {
        /** @var CashSession|null */
        return CashSession::query()
            ->where('pos_counter_id', $counter->getKey())
            ->where('status', CashSessionStatus::Open->value)
            ->latest('opened_at')
            ->first();
    }

    public function open(array $data, User $actor): CashSession
    {
        if (! empty($data['client_uuid']) && ($existing = CashSession::query()->where('client_uuid', $data['client_uuid'])->first())) {
            return $existing;
        }

        $counter = $this->counterForDevice($data['device_id'], $data['counter_name'] ?? null);
        $openedAt = RecordedAt::parse($data['opened_at'] ?? null, 'opened_at');

        return DatabaseConflicts::retry(fn (): CashSession => DB::transaction(function () use ($data, $actor, $counter, $openedAt): CashSession {
            PosCounter::query()->whereKey($counter->getKey())->lockForUpdate()->first();

            // The same Day Open sent twice at once: the copy that waited for the lock returns the session.
            if (! empty($data['client_uuid']) && ($existing = CashSession::query()->where('client_uuid', $data['client_uuid'])->first())) {
                return $existing;
            }

            $open = CashSession::query()->where('open_counter_key', $counter->getKey())->with('openedBy:id,name')->first();
            if ($open) {
                throw ValidationException::withMessages([
                    'counter' => ["{$counter->name} is already open — opened by {$open->openedBy?->name} at {$open->opened_at->format('d M H:i')}. Close it first."],
                ]);
            }

            /** @var CashSession $session */
            $session = CashSession::query()->create([
                'client_uuid' => $data['client_uuid'] ?? null,
                'branch_id' => $counter->branch_id,
                'pos_counter_id' => $counter->getKey(),
                'open_counter_key' => $counter->getKey(),
                'business_date' => $openedAt->toDateString(),
                'status' => CashSessionStatus::Open->value,
                'opened_by' => $actor->getKey(),
                'opened_at' => $openedAt,
                'opening_cash' => round((float) $data['opening_cash'], 2),
                'opening_note' => $data['note'] ?? null,
            ]);

            $this->event($session, 'opened', $actor, ['opening_cash' => (float) $session->opening_cash, 'offline' => isset($data['opened_at'])]);
            $this->activityLog->log($actor, 'cash_session.opened', "{$counter->name} opened with ".Money::format($session->opening_cash), $session);

            return $session;
        }));
    }

    public function find(string $uuid): CashSession
    {
        /** @var CashSession */
        return CashSession::query()->with(['counter', 'openedBy:id,name', 'closedBy:id,name'])->where('uuid', $uuid)->first()
            ?? throw (new ModelNotFoundException)->setModel(CashSession::class, [$uuid]);
    }

    public function forTransaction(?string $sessionUuid): ?CashSession
    {
        if ($sessionUuid) {
            return $this->find($sessionUuid);
        }

        if (config('pos.cash_sessions.required')) {
            throw ValidationException::withMessages(['cash_session_uuid' => ['Open the counter (Day Open) before taking money.']]);
        }

        return null;
    }

    public function admit(CashSession $session, ?string $clientUuid): CashSession
    {
        /** @var CashSession $locked */
        $locked = CashSession::query()->whereKey($session->getKey())->lockForUpdate()->firstOrFail();

        if ($locked->status === CashSessionStatus::Open) {
            return $locked;
        }

        $awaited = $locked->awaited_transactions ?? [];
        if ($locked->status === CashSessionStatus::Closing && $clientUuid && in_array($clientUuid, $awaited, true)) {
            return $locked;
        }

        // The refusal is thrown out of the caller's transaction, which then
        // rolls back — so the audit line is written once that has happened.
        $refused = fn () => $this->event($locked, 'late_transaction_refused', null, ['client_uuid' => $clientUuid]);
        DB::transactionLevel() > 0 ? DB::afterRollBack($refused) : $refused();

        throw ValidationException::withMessages([
            'cash_session_uuid' => ['This counter was closed at '.$locked->closed_at?->format('d M H:i').' — the transaction was not added to it. It stays on the till for an admin to reconcile.'],
        ]);
    }

    public function recordMovement(CashSession $session, array $data, User $actor): CashMovement
    {
        if (! empty($data['client_uuid']) && ($existing = CashMovement::query()->where('client_uuid', $data['client_uuid'])->first())) {
            return $existing;
        }

        $type = CashMovementType::from($data['type']);
        $amount = round((float) $data['amount'], 2);
        $occurredAt = RecordedAt::parse($data['occurred_at'] ?? null, 'occurred_at');

        $movement = DatabaseConflicts::retry(fn (): CashMovement => DB::transaction(function () use ($session, $data, $actor, $type, $amount, $occurredAt): CashMovement {
            if (! empty($data['client_uuid']) && ($existing = CashMovement::query()->where('client_uuid', $data['client_uuid'])->first())) {
                return $existing;
            }
            $session = $this->admit($session, $data['client_uuid'] ?? null);

            $expenseId = null;
            if ($type === CashMovementType::Expense) {
                $expenseId = Expense::query()->create([
                    'branch_id' => $session->branch_id,
                    'cash_session_id' => $session->getKey(),
                    'title' => $data['reason'],
                    'category' => $data['expense_category'] ?? ExpenseCategory::Other->value,
                    'amount' => $amount,
                    'date' => $occurredAt->toDateString(),
                    'payment_method' => PaymentMethod::Cash->value,
                    'description' => 'Paid from the drawer at the till.',
                    'created_by' => $actor->getKey(),
                ])->getKey();
            }

            /** @var CashMovement */
            return CashMovement::query()->create([
                'client_uuid' => $data['client_uuid'] ?? null,
                'cash_session_id' => $session->getKey(),
                'branch_id' => $session->branch_id,
                'type' => $type->value,
                'amount' => $amount,
                'reason' => $data['reason'],
                'expense_id' => $expenseId,
                'created_by' => $actor->getKey(),
                'occurred_at' => $occurredAt,
            ]);
        }));

        $this->activityLog->log($actor, 'cash_session.movement', "{$type->label()} ".Money::format($amount).": {$movement->reason}", $session);
        $this->finalizeIfComplete($session);

        return $movement;
    }

    public function close(CashSession $session, array $data, User $actor): CashSession
    {
        $closed = DatabaseConflicts::retry(fn (): CashSession => DB::transaction(function () use ($session, $data, $actor): CashSession {
            /** @var CashSession $session */
            $session = CashSession::query()->whereKey($session->getKey())->lockForUpdate()->firstOrFail();

            // A repeated close (the reply was lost) gets the same answer.
            if ($session->status !== CashSessionStatus::Open) {
                if (($data['client_uuid'] ?? null) && ($session->closing_snapshot['client_uuid'] ?? null) === $data['client_uuid']) {
                    return $session;
                }
                throw ValidationException::withMessages(['cash_session' => ['This counter session is already closed.']]);
            }

            $closedAt = RecordedAt::parse($data['closed_at'] ?? null, 'closed_at');
            $counted = round((float) $data['counted_cash'], 2);
            $missing = $this->missingTransactions($session, $data['transactions'] ?? []);
            $figures = $this->summary($session);
            $difference = round($counted - $figures['expected_cash'], 2);
            $tillExpected = isset($data['till_expected_cash']) ? round((float) $data['till_expected_cash'], 2) : null;
            $note = trim((string) ($data['note'] ?? ''));

            // With everything on the server the difference is final, and an
            // unexplained one is refused. While offline sales are still on
            // their way the till checked it against its own complete count.
            if ($missing === [] && abs($difference) >= 0.01 && $note === '') {
                // The drawer matched the till's own figure, so the cashier had
                // nothing to explain: the till didn't know about something
                // (e.g. a refund paid from this drawer from the admin panel,
                // or a close queued offline). Recorded — never hidden — for
                // an admin to review.
                if ($tillExpected === null || abs($counted - $tillExpected) >= 0.01) {
                    throw ValidationException::withMessages(['note' => ['The counted cash is '.($difference < 0 ? 'short by ' : 'over by ').Money::format(abs($difference)).' — say why.']]);
                }
                $note = 'Counted cash matched the till ('.Money::format($tillExpected).'); the server expects '.Money::format($figures['expected_cash']).' — an admin should review the difference.';
            }

            $session->update([
                'status' => ($missing === [] ? CashSessionStatus::Closed : CashSessionStatus::Closing)->value,
                // The counter is free for its next session either way.
                'open_counter_key' => null,
                'closed_by' => $actor->getKey(),
                'closed_at' => $closedAt,
                'counted_cash' => $counted,
                'expected_cash' => $figures['expected_cash'],
                'difference' => $difference,
                'closing_note' => $note !== '' ? $note : null,
                'closing_snapshot' => [...$figures, 'client_uuid' => $data['client_uuid'] ?? null, 'till_expected_cash' => $tillExpected],
                'awaited_transactions' => $missing ?: null,
                'finalized_at' => $missing === [] ? Carbon::now() : null,
            ]);

            $this->event($session, $missing === [] ? 'closed' : 'close_pending', $actor, [
                'counted_cash' => $counted, 'expected_cash' => $figures['expected_cash'], 'difference' => $difference, 'awaiting' => count($missing),
            ]);

            return $session;
        }));

        $this->activityLog->log($actor, 'cash_session.closed', "{$closed->counter?->name} closed — counted ".Money::format($closed->counted_cash).', difference '.Money::format($closed->difference), $closed);

        return $this->find($closed->uuid);
    }

    public function finalizeIfComplete(CashSession $session): CashSession
    {
        if ($session->fresh()?->status !== CashSessionStatus::Closing) {
            return $session;
        }

        return DatabaseConflicts::retry(fn (): CashSession => DB::transaction(function () use ($session): CashSession {
            /** @var CashSession $session */
            $session = CashSession::query()->whereKey($session->getKey())->lockForUpdate()->firstOrFail();
            if ($session->status !== CashSessionStatus::Closing) {
                return $session;
            }

            $missing = $this->missingTransactions($session, $session->awaited_transactions ?? []);
            if ($missing !== []) {
                $session->update(['awaited_transactions' => $missing]);

                return $session;
            }

            $figures = $this->summary($session);
            $difference = round((float) $session->counted_cash - $figures['expected_cash'], 2);
            $session->update([
                'status' => CashSessionStatus::Closed->value,
                'expected_cash' => $figures['expected_cash'],
                'difference' => $difference,
                'closing_snapshot' => [...$figures, 'client_uuid' => $session->closing_snapshot['client_uuid'] ?? null, 'till_expected_cash' => $session->closing_snapshot['till_expected_cash'] ?? null],
                'awaited_transactions' => null,
                'finalized_at' => Carbon::now(),
            ]);
            $this->event($session, 'finalized', null, ['expected_cash' => $figures['expected_cash'], 'difference' => $difference]);

            return $session;
        }));
    }

    public function reopen(CashSession $session, string $reason, User $actor): CashSession
    {
        $reopened = DatabaseConflicts::retry(fn (): CashSession => DB::transaction(function () use ($session, $reason, $actor): CashSession {
            /** @var CashSession $session */
            $session = CashSession::query()->whereKey($session->getKey())->lockForUpdate()->firstOrFail();

            if ($session->status !== CashSessionStatus::Closed) {
                throw ValidationException::withMessages(['cash_session' => ['Only a closed counter session can be reopened.']]);
            }
            if (CashSession::query()->where('open_counter_key', $session->pos_counter_id)->exists()) {
                throw ValidationException::withMessages(['cash_session' => ['This counter already has an open session — close it first.']]);
            }

            // The closing it replaces stays in the audit trail.
            $this->event($session, 'reopened', $actor, [
                'reason' => $reason,
                'previous_close' => [
                    'closed_at' => $session->closed_at?->toIso8601String(), 'counted_cash' => (float) $session->counted_cash,
                    'expected_cash' => (float) $session->expected_cash, 'difference' => (float) $session->difference,
                    'note' => $session->closing_note, 'closed_by' => $session->closed_by,
                ],
            ]);

            $session->update([
                'status' => CashSessionStatus::Open->value,
                'open_counter_key' => $session->pos_counter_id,
                'closed_by' => null, 'closed_at' => null, 'counted_cash' => null, 'expected_cash' => null,
                'difference' => null, 'closing_note' => null, 'closing_snapshot' => null, 'finalized_at' => null,
                'reopen_count' => $session->reopen_count + 1,
            ]);

            return $session;
        }));

        $this->activityLog->log($actor, 'cash_session.reopened', "Counter session reopened: {$reason}", $reopened);

        return $this->find($reopened->uuid);
    }

    public function summary(CashSession $session): array
    {
        $sessionId = $session->getKey();
        $cash = PaymentMethod::Cash->value;

        $collected = Payment::query()->where('cash_session_id', $sessionId)->toBase()
            ->selectRaw('method, SUM(amount) as total, COUNT(*) as count')->groupBy('method')->get()->keyBy('method');
        $refunded = Payment::query()->where('refund_cash_session_id', $sessionId)->toBase()
            ->selectRaw('method, SUM(amount) as total, COUNT(*) as count')->groupBy('method')->get()->keyBy('method');

        // Money taken here for bills raised elsewhere / earlier: recoveries.
        $recoveries = Payment::query()->where('payments.cash_session_id', $sessionId)
            ->whereHas('invoice', fn (Builder $q) => $q->where(fn (Builder $w) => $w->whereNull('cash_session_id')->orWhere('cash_session_id', '!=', $sessionId)))
            ->toBase()->selectRaw('method, SUM(amount) as total, COUNT(*) as count')->groupBy('method')->get()->keyBy('method');

        $movements = CashMovement::query()->where('cash_session_id', $sessionId)->toBase()
            ->selectRaw('type, SUM(amount) as total, COUNT(*) as count')->groupBy('type')->get()->keyBy('type');

        $bills = Invoice::query()->where('cash_session_id', $sessionId);
        $billed = (clone $bills)->where('payment_status', '!=', InvoicePaymentStatus::Cancelled->value);

        $sum = fn ($rows, string $key): float => round((float) ($rows[$key]->total ?? 0), 2);
        $opening = round((float) $session->opening_cash, 2);
        $cashIn = $sum($movements, CashMovementType::CashIn->value);
        $cashOut = $sum($movements, CashMovementType::CashOut->value);
        $expenses = $sum($movements, CashMovementType::Expense->value);
        $cashCollected = $sum($collected, $cash);
        $cashRefunded = $sum($refunded, $cash);

        return [
            'opening_cash' => $opening,
            'billed_total' => round((float) (clone $billed)->sum('total'), 2),
            'billed_count' => (clone $billed)->count(),
            'voided_count' => (clone $bills)->where('payment_status', InvoicePaymentStatus::Cancelled->value)->count(),
            'outstanding_total' => round((float) (clone $billed)->selectRaw('COALESCE(SUM(total - paid_amount), 0) as o')->value('o'), 2),
            'collected' => collect(PaymentMethod::cases())->map(fn (PaymentMethod $m) => [
                'method' => $m->value, 'label' => $m->label(), 'amount' => $sum($collected, $m->value), 'count' => (int) ($collected[$m->value]->count ?? 0),
            ])->values()->all(),
            'collected_total' => round((float) $collected->sum('total'), 2),
            'recoveries_total' => round((float) $recoveries->sum('total'), 2),
            'recoveries_cash' => $sum($recoveries, $cash),
            'recoveries_count' => (int) $recoveries->sum('count'),
            'refunds' => collect(PaymentMethod::cases())->map(fn (PaymentMethod $m) => [
                'method' => $m->value, 'label' => $m->label(), 'amount' => $sum($refunded, $m->value), 'count' => (int) ($refunded[$m->value]->count ?? 0),
            ])->values()->all(),
            'cash_in' => $cashIn,
            'cash_out' => $cashOut,
            'expenses' => $expenses,
            'cash_collected' => $cashCollected,
            'cash_refunded' => $cashRefunded,
            'expected_cash' => round($opening + $cashCollected + $cashIn - $cashRefunded - $cashOut - $expenses, 2),
        ];
    }

    public function list(int $perPage = 15): LengthAwarePaginator
    {
        $request = request();

        return CashSession::query()
            ->with(['counter', 'openedBy:id,name', 'closedBy:id,name', 'branch'])
            ->when($request->query('status'), fn (Builder $q, $status) => $q->where('status', $status))
            ->when($request->query('date_from'), fn (Builder $q, $from) => $q->whereDate('business_date', '>=', $from))
            ->when($request->query('date_to'), fn (Builder $q, $to) => $q->whereDate('business_date', '<=', $to))
            ->latest('opened_at')
            ->latest('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    public function collections(string $from, string $to): array
    {
        $received = fn (): Builder => Payment::query()->whereBetween('paid_at', [$from.' 00:00:00', $to.' 23:59:59']);

        $byCashier = $received()->toBase()
            ->leftJoin('users', 'users.id', '=', 'payments.created_by')
            ->selectRaw('COALESCE(users.name, ?) as cashier, payments.method, SUM(payments.amount) as total, COUNT(*) as count', ['—'])
            ->groupBy('cashier', 'payments.method')->get()
            ->groupBy('cashier')->map(fn ($rows, $cashier) => [
                'cashier' => $cashier,
                'total' => round((float) $rows->sum('total'), 2),
                'by_method' => $rows->mapWithKeys(fn ($r) => [$r->method => round((float) $r->total, 2)])->all(),
                'count' => (int) $rows->sum('count'),
            ])->values()->sortByDesc('total')->values()->all();

        $byBranch = $received()->toBase()
            ->join('branches', 'branches.id', '=', 'payments.branch_id')
            ->selectRaw('branches.name as branch, SUM(payments.amount) as total, SUM(CASE WHEN payments.method = ? THEN payments.amount ELSE 0 END) as cash, COUNT(*) as count', [PaymentMethod::Cash->value])
            ->groupBy('branches.name')->get()
            ->map(fn ($r) => ['branch' => $r->branch, 'total' => round((float) $r->total, 2), 'cash' => round((float) $r->cash, 2), 'count' => (int) $r->count])->all();

        $byMethod = $received()->toBase()->selectRaw('method, SUM(amount) as total, COUNT(*) as count')->groupBy('method')->get()->keyBy('method');

        // Collected after the day the bill was raised: earlier bills recovered.
        $recoveries = $received()->toBase()
            ->join('invoices', 'invoices.id', '=', 'payments.invoice_id')
            ->whereRaw('DATE(invoices.issue_date) < DATE(payments.paid_at)')
            ->selectRaw('SUM(payments.amount) as total, COUNT(*) as count')->first();

        $refunds = Payment::query()->whereNotNull('refunded_at')->whereBetween('refunded_at', [$from.' 00:00:00', $to.' 23:59:59'])->toBase()
            ->selectRaw('method, SUM(amount) as total, COUNT(*) as count')->groupBy('method')->get()->keyBy('method');

        $sessions = CashSession::query()->whereBetween('business_date', [$from, $to]);

        return [
            'from' => $from,
            'to' => $to,
            'collected_total' => round((float) $byMethod->sum('total'), 2),
            'by_method' => collect(PaymentMethod::cases())->map(fn (PaymentMethod $m) => [
                'method' => $m->value, 'label' => $m->label(),
                'amount' => round((float) ($byMethod[$m->value]->total ?? 0), 2), 'count' => (int) ($byMethod[$m->value]->count ?? 0),
                'refunded' => round((float) ($refunds[$m->value]->total ?? 0), 2),
            ])->all(),
            'by_cashier' => $byCashier,
            'by_branch' => $byBranch,
            'recoveries' => ['total' => round((float) ($recoveries->total ?? 0), 2), 'count' => (int) ($recoveries->count ?? 0)],
            'refunded_total' => round((float) $refunds->sum('total'), 2),
            'sessions' => [
                'open' => (clone $sessions)->where('status', CashSessionStatus::Open->value)->count(),
                'closing' => (clone $sessions)->where('status', CashSessionStatus::Closing->value)->count(),
                'closed' => (clone $sessions)->where('status', CashSessionStatus::Closed->value)->count(),
                'shortage_total' => round((float) (clone $sessions)->where('difference', '<', 0)->sum('difference'), 2),
                'overage_total' => round((float) (clone $sessions)->where('difference', '>', 0)->sum('difference'), 2),
            ],
        ];
    }

    /**
     * Which of the till's transactions (client ids of its sales, collections
     * and movements in this session) the server hasn't got yet.
     *
     * @param  array<int, string>  $clientUuids
     * @return array<int, string>
     */
    private function missingTransactions(CashSession $session, array $clientUuids): array
    {
        $ids = array_values(array_unique(array_filter($clientUuids, fn ($id) => is_string($id) && $id !== '')));
        if ($ids === []) {
            return [];
        }

        $found = Invoice::query()->withTrashed()->whereIn('idempotency_key', $ids)->pluck('idempotency_key')
            ->merge(Payment::query()->whereIn('client_uuid', $ids)->pluck('client_uuid'))
            ->merge(CashMovement::query()->whereIn('client_uuid', $ids)->pluck('client_uuid'))
            ->all();

        return array_values(array_diff($ids, $found));
    }

    private function event(CashSession $session, string $type, ?User $actor, array $data = []): void
    {
        CashSessionEvent::query()->create([
            'cash_session_id' => $session->getKey(),
            'type' => $type,
            'user_id' => $actor?->getKey(),
            'data' => $data,
            'created_at' => Carbon::now(),
        ]);
    }
}
