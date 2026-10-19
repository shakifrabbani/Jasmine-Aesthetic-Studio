<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\CashMovement;
use App\Models\CashSession;
use App\Models\PosCounter;
use App\Models\User;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * Counters and their cash sessions (Day Open → Counter Close) in the
 * request's branch. Every figure is derived from the payments, refunds and
 * movements recorded against the session — never stored as a running total.
 */
interface CashRegisterServiceInterface
{
    /** This device's counter at the branch (registered on first use). */
    public function counterForDevice(string $deviceId, ?string $name = null): PosCounter;

    /** The counter's open — or still-reconciling — session, if any. */
    public function currentSession(PosCounter $counter): ?CashSession;

    /** Day Open. Idempotent by client_uuid; refuses a second open session on the counter. */
    public function open(array $data, User $actor): CashSession;

    public function find(string $uuid): CashSession;

    /** @return array<string, mixed> the session's live figures, expected drawer cash included */
    public function summary(CashSession $session): array;

    /** Cash in / out / petty-cash expense. Idempotent by client_uuid. */
    public function recordMovement(CashSession $session, array $data, User $actor): CashMovement;

    /**
     * Counter Close. Closed at once when every transaction the till lists has
     * reached the server; otherwise "closing" until the missing ones sync.
     */
    public function close(CashSession $session, array $data, User $actor): CashSession;

    /**
     * Inside a sale/payment/movement transaction: lock the session and check
     * it may take this transaction (open, or closing and expecting it).
     */
    public function admit(CashSession $session, ?string $clientUuid): CashSession;

    /** A closing session whose awaited transactions have all arrived becomes closed. */
    public function finalizeIfComplete(CashSession $session): CashSession;

    /** An admin reopens a closed session (reason required; history kept). */
    public function reopen(CashSession $session, string $reason, User $actor): CashSession;

    public function list(int $perPage = 15): LengthAwarePaginator;

    /**
     * Money actually received (and refunded) between two dates, by cashier,
     * branch and method — plus recoveries of earlier bills and the counters'
     * shortages/overages. The request's branch, or every branch.
     *
     * @return array<string, mixed>
     */
    public function collections(string $from, string $to): array;

    /** The session the till names, when cash sessions are required or one was given. */
    public function forTransaction(?string $sessionUuid): ?CashSession;
}
