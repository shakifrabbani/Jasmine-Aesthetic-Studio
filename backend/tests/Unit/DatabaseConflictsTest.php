<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Support\DatabaseConflicts;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use PDOException;
use Tests\TestCase;

class DatabaseConflictsTest extends TestCase
{
    private function mariaDbSnapshotConflict(): QueryException
    {
        return new QueryException('mysql', 'select * from `coupons` where `id` = 1 for update', [], new PDOException(
            "SQLSTATE[HY000]: General error: 1020 Record has changed since last read in table 'coupons'; try restarting transaction",
        ));
    }

    private function duplicate(string $key): UniqueConstraintViolationException
    {
        return new UniqueConstraintViolationException('mysql', 'insert into `invoices`', [], new PDOException(
            "SQLSTATE[23000]: Integrity constraint violation: 1062 Duplicate entry 'x' for key 'invoices_{$key}_unique'",
        ));
    }

    public function test_a_sale_that_collides_is_run_again_until_it_goes_through(): void
    {
        $calls = 0;
        $result = DatabaseConflicts::retry(function () use (&$calls) {
            if (++$calls < 3) {
                throw $this->mariaDbSnapshotConflict();
            }

            return 'bill';
        });

        $this->assertSame('bill', $result);
        $this->assertSame(3, $calls);
    }

    public function test_losing_the_race_for_a_key_is_retried_but_other_duplicates_are_not(): void
    {
        foreach (['idempotency_key', 'invoice_number', 'phone_normalized'] as $key) {
            $this->assertTrue(DatabaseConflicts::isConflict($this->duplicate($key)), $key);
        }
        $this->assertFalse(DatabaseConflicts::isConflict($this->duplicate('email')));
    }

    /** QA 2026-12-02: SQLite names a clash by its columns, not its index; a till's first contact raced into a 500 there. */
    public function test_the_same_races_are_recognised_on_sqlite(): void
    {
        $sqlite = fn (string $columns) => new UniqueConstraintViolationException('sqlite', 'insert into "x"', [], new PDOException(
            "SQLSTATE[23000]: Integrity constraint violation: 19 UNIQUE constraint failed: {$columns}",
        ));
        $mysql = new UniqueConstraintViolationException('mysql', 'insert into `pos_counters`', [], new PDOException(
            "SQLSTATE[23000]: Integrity constraint violation: 1062 Duplicate entry '1-abc' for key 'pos_counters_branch_id_device_id_unique'",
        ));

        $this->assertTrue(DatabaseConflicts::isConflict($sqlite('pos_counters.branch_id, pos_counters.device_id')));
        $this->assertTrue(DatabaseConflicts::isConflict($mysql));
        $this->assertTrue(DatabaseConflicts::isConflict($sqlite('pos_cash_sessions.client_uuid')));
        $this->assertTrue(DatabaseConflicts::isConflict($sqlite('invoices.invoice_number')));
        $this->assertFalse(DatabaseConflicts::isConflict($sqlite('users.email')));
        $this->assertFalse(DatabaseConflicts::isConflict($sqlite('pos_counters.branch_id, pos_counters.name')));
    }

    public function test_a_refusal_is_never_retried(): void
    {
        $calls = 0;

        try {
            DatabaseConflicts::retry(function () use (&$calls) {
                $calls++;
                throw ValidationException::withMessages(['coupon_code' => ['This coupon has already been used.']]);
            });
        } catch (ValidationException) {
        }

        $this->assertSame(1, $calls);
    }

    public function test_it_gives_up_after_the_configured_attempts(): void
    {
        config(['pos.conflict_attempts' => 4]);
        $calls = 0;

        $this->expectException(QueryException::class);
        try {
            DatabaseConflicts::retry(function () use (&$calls) {
                $calls++;
                throw $this->mariaDbSnapshotConflict();
            });
        } finally {
            $this->assertSame(4, $calls);
        }
    }

    public function test_inside_someone_elses_transaction_it_does_not_retry(): void
    {
        $calls = 0;

        DB::beginTransaction();
        try {
            DatabaseConflicts::retry(function () use (&$calls) {
                $calls++;
                throw $this->mariaDbSnapshotConflict();
            });
        } catch (QueryException) {
        } finally {
            DB::rollBack();
        }

        $this->assertSame(1, $calls);
    }
}
