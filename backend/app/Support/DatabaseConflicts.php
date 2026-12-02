<?php

declare(strict_types=1);

namespace App\Support;

use Closure;
use Illuminate\Contracts\Database\ConcurrencyErrorDetector;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Two tills charging at the same moment conflict in the database, and the
 * database says so: a deadlock, a lock-wait timeout, or — on MariaDB 11.6+,
 * whose REPEATABLE READ has innodb_snapshot_isolation on — error 1020
 * "Record has changed since last read … try restarting transaction" when a
 * locking read (the invoice number, a coupon, a new client) meets a row
 * another sale committed after this one started. Each such sale is one
 * transaction that rolled back whole, so the answer is the one the database
 * gives: run it again, on a fresh snapshot.
 *
 * Also retried: losing the race to insert the same idempotency key, invoice
 * number or client phone key — the next attempt reads the winner's row (the
 * already-issued bill, the next number, the existing client) — and the same
 * for a till's transaction id (client_uuid: a Day Open, bill payment or cash
 * movement sent twice at once) and a till's first contact (its counter).
 * Each such unit checks for the winner's row inside its transaction.
 *
 * Only a top-level unit of work is retried. Inside someone else's
 * transaction a conflict has already rolled back more than this unit, so it
 * is left to them.
 */
final class DatabaseConflicts
{
    /**
     * Unique keys whose clash means "someone else just did this — look again",
     * each as the columns it is made of. MySQL names a clash by its index
     * (pos_counters_branch_id_device_id_unique), SQLite by its columns
     * (pos_counters.branch_id, pos_counters.device_id): both name every column.
     */
    private const array RACE_KEYS = [['idempotency_key'], ['invoice_number'], ['phone_normalized'], ['client_uuid'], ['branch_id', 'device_id']];

    /**
     * @template T
     *
     * @param  Closure(): T  $work  a unit that is safe to repeat — it does all its writes in one transaction
     * @return T
     */
    public static function retry(Closure $work): mixed
    {
        if (DB::transactionLevel() > 0) {
            return $work();
        }

        $attempts = max(1, (int) config('pos.conflict_attempts', 10));

        return retry(
            $attempts,
            fn () => $work(),
            // A short, growing, jittered pause so the contenders don't collide in step again.
            fn (int $attempt) => random_int(15, 60) * $attempt,
            fn (Throwable $e) => self::isConflict($e),
        );
    }

    public static function isConflict(Throwable $e): bool
    {
        if (app(ConcurrencyErrorDetector::class)->causedByConcurrencyError($e)) {
            return true;
        }

        if ($e instanceof UniqueConstraintViolationException) {
            foreach (self::RACE_KEYS as $columns) {
                $named = array_filter($columns, fn (string $column): bool => str_contains($e->getMessage(), $column));
                if (count($named) === count($columns)) {
                    return true;
                }
            }
        }

        return false;
    }
}
