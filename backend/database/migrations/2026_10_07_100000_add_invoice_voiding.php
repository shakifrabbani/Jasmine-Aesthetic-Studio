<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Voiding: a branch reverses a bill it issued (wrong items, cancelled on the
 * spot). Unlike the Super Admin's delete, a voided invoice stays on record —
 * who voided it, when and why — so every branch's numbering stays gap-free
 * and the owner can audit every reversal.
 *
 * bookings.invoice_id links every appointment a bill completed (a till sale
 * with three services makes three bookings; invoices.booking_id only holds
 * the first), so a void can cancel all of them.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->timestamp('voided_at')->nullable()->after('sent_at');
            $table->foreignId('voided_by')->nullable()->after('voided_at')->constrained('users')->nullOnDelete();
            $table->string('void_reason', 500)->nullable()->after('voided_by');
        });

        Schema::table('bookings', function (Blueprint $table) {
            $table->foreignId('invoice_id')->nullable()->after('invoice_number')->constrained('invoices')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->dropConstrainedForeignId('invoice_id');
        });

        Schema::table('invoices', function (Blueprint $table) {
            $table->dropConstrainedForeignId('voided_by');
            $table->dropColumn(['voided_at', 'void_reason']);
        });
    }
};
