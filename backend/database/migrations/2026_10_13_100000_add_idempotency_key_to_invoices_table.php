<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A till that loses the server's reply (flaky connection) can't tell whether
 * its sale went through, and the cashier presses Charge again. The POS sends
 * one key per sale; the unique index makes a repeat of that key find the
 * bill already issued instead of ringing the sale up twice.
 *
 * Nullable: bills raised any other way — and every existing bill — have none.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->string('idempotency_key', 64)->nullable()->unique()->after('source');
        });
    }

    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropUnique(['idempotency_key']);
            $table->dropColumn('idempotency_key');
        });
    }
};
