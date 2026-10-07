<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // MySQL ENUM columns can't gain values via addColumn/change() —
        // MODIFY is the only way to widen the allowed set in place. SQLite
        // (the test suite's driver) has no MODIFY; the schema builder's
        // change() rebuilds the table with the widened CHECK constraint.
        if (DB::getDriverName() === 'sqlite') {
            Schema::table('bookings', function (Blueprint $table) {
                $table->enum('status', ['pending', 'approved', 'rejected', 'completed', 'cancelled'])->default('pending')->change();
            });
        } else {
            DB::statement("ALTER TABLE bookings MODIFY status ENUM('pending','approved','rejected','completed','cancelled') NOT NULL DEFAULT 'pending'");
        }

        Schema::table('bookings', function (Blueprint $table) {
            $table->string('payment_status', 20)->default('unpaid')->after('price');
            $table->string('payment_method', 20)->nullable()->after('payment_status');
            $table->dateTime('paid_at')->nullable()->after('payment_method');
            $table->string('invoice_number', 20)->nullable()->unique()->after('paid_at');
            $table->dateTime('reminder_sent_at')->nullable()->after('invoice_number');
        });
    }

    public function down(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->dropColumn(['payment_status', 'payment_method', 'paid_at', 'invoice_number', 'reminder_sent_at']);
        });

        DB::statement("UPDATE bookings SET status = 'pending' WHERE status IN ('approved','rejected')");

        if (DB::getDriverName() === 'sqlite') {
            Schema::table('bookings', function (Blueprint $table) {
                $table->enum('status', ['pending', 'completed', 'cancelled'])->default('pending')->change();
            });
        } else {
            DB::statement("ALTER TABLE bookings MODIFY status ENUM('pending','completed','cancelled') NOT NULL DEFAULT 'pending'");
        }
    }
};
