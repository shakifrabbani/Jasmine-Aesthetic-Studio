<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The till's cash register, billing tabs and offline sync. Additive only —
 * no existing column changes and no existing row is touched.
 *
 * - pos_counters: a till device in a branch (its counter). One device is
 *   one counter per branch, so two devices never share a drawer.
 * - cash_sessions: one counter's shift, from Day Open to Counter Close.
 *   open_counter_key holds the counter's id while the session is open or
 *   closing (null once closed) and is unique: a counter can never have two
 *   sessions open. client_uuid makes an offline-opened session sync once.
 * - cash_movements: cash put in / taken out of a drawer (a petty-cash
 *   expense also creates an Expense row).
 * - cash_session_events: the session's permanent audit trail.
 * - payments.cash_session_id / received_at: the session and moment money
 *   was actually collected (paid_at stays the collection date).
 *   payments.refunded_at / refund_cash_session_id: when, and from which
 *   drawer, it was given back. payments.client_uuid: a collection recorded
 *   at a till syncs exactly once.
 * - invoices.cash_session_id: the session the bill was rung up in;
 *   offline_recorded_at / review_reason: an offline sale and why it needs
 *   a look (e.g. the menu price changed while the till was offline).
 * - expenses.cash_session_id: a petty-cash expense paid from a drawer.
 * - users.pos_tab_limit: open bills a POS login may hold at once (null =
 *   the default, config pos.tabs.default).
 *
 * down() drops all of it (and the sessions recorded) — back up first.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pos_counters', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('branch_id')->constrained('branches');
            $table->string('device_id', 64);
            $table->string('name', 60);
            $table->boolean('is_active')->default(true);
            $table->dateTime('last_seen_at')->nullable();
            $table->timestamps();

            // A device is one counter per branch (a Super Admin's till can switch branch).
            $table->unique(['branch_id', 'device_id']);
            $table->index(['branch_id', 'is_active']);
        });

        Schema::create('cash_sessions', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('client_uuid', 64)->nullable()->unique();
            $table->foreignId('branch_id')->constrained('branches');
            $table->foreignId('pos_counter_id')->constrained('pos_counters');
            $table->unsignedBigInteger('open_counter_key')->nullable()->unique();
            $table->date('business_date');
            $table->string('status', 20);
            $table->foreignId('opened_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('opened_at');
            $table->decimal('opening_cash', 12, 2);
            $table->text('opening_note')->nullable();
            $table->foreignId('closed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('closed_at')->nullable();
            $table->decimal('counted_cash', 12, 2)->nullable();
            $table->decimal('expected_cash', 12, 2)->nullable();
            $table->decimal('difference', 12, 2)->nullable();
            $table->text('closing_note')->nullable();
            $table->json('closing_snapshot')->nullable();
            $table->json('awaited_transactions')->nullable();
            $table->dateTime('finalized_at')->nullable();
            $table->unsignedInteger('reopen_count')->default(0);
            $table->timestamps();

            $table->index(['branch_id', 'business_date']);
            $table->index(['branch_id', 'status']);
        });

        Schema::create('cash_movements', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('client_uuid', 64)->nullable()->unique();
            $table->foreignId('cash_session_id')->constrained('cash_sessions');
            $table->foreignId('branch_id')->constrained('branches');
            $table->string('type', 20);
            $table->decimal('amount', 12, 2);
            $table->string('reason', 255);
            $table->foreignId('expense_id')->nullable()->constrained('expenses')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('occurred_at');
            $table->timestamps();

            $table->index(['cash_session_id', 'type']);
        });

        Schema::create('cash_session_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cash_session_id')->constrained('cash_sessions');
            $table->string('type', 40);
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->json('data')->nullable();
            $table->dateTime('created_at');

            $table->index(['cash_session_id', 'created_at']);
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->foreignId('cash_session_id')->nullable()->after('branch_id')->constrained('cash_sessions')->nullOnDelete();
            $table->dateTime('received_at')->nullable()->after('paid_at');
            $table->dateTime('refunded_at')->nullable()->after('status');
            $table->foreignId('refund_cash_session_id')->nullable()->after('refunded_at')->constrained('cash_sessions')->nullOnDelete();
            $table->string('client_uuid', 64)->nullable()->unique()->after('uuid');
        });

        Schema::table('invoices', function (Blueprint $table) {
            $table->foreignId('cash_session_id')->nullable()->after('branch_id')->constrained('cash_sessions')->nullOnDelete();
            $table->dateTime('offline_recorded_at')->nullable()->after('idempotency_key');
            $table->string('review_reason', 500)->nullable()->after('offline_recorded_at');
        });

        Schema::table('expenses', function (Blueprint $table) {
            $table->foreignId('cash_session_id')->nullable()->after('branch_id')->constrained('cash_sessions')->nullOnDelete();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->unsignedSmallInteger('pos_tab_limit')->nullable()->after('role');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('pos_tab_limit');
        });
        Schema::table('expenses', function (Blueprint $table) {
            $table->dropConstrainedForeignId('cash_session_id');
        });
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropConstrainedForeignId('cash_session_id');
            $table->dropColumn(['offline_recorded_at', 'review_reason']);
        });
        Schema::table('payments', function (Blueprint $table) {
            $table->dropUnique(['client_uuid']);
            $table->dropConstrainedForeignId('refund_cash_session_id');
            $table->dropConstrainedForeignId('cash_session_id');
            $table->dropColumn(['received_at', 'refunded_at', 'client_uuid']);
        });
        Schema::dropIfExists('cash_session_events');
        Schema::dropIfExists('cash_movements');
        Schema::dropIfExists('cash_sessions');
        Schema::dropIfExists('pos_counters');
    }
};
