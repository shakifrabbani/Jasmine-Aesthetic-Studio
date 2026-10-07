<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Same MODIFY-only constraint as the earlier ENUM widening — see
        // the 2026_08_09_090000 migration's comment (incl. the SQLite branch).
        if (DB::getDriverName() === 'sqlite') {
            Schema::table('bookings', function (Blueprint $table) {
                $table->enum('status', ['pending', 'approved', 'rejected', 'completed', 'cancelled', 'no_show'])->default('pending')->change();
            });
        } else {
            DB::statement("ALTER TABLE bookings MODIFY status ENUM('pending','approved','rejected','completed','cancelled','no_show') NOT NULL DEFAULT 'pending'");
        }

        Schema::table('bookings', function (Blueprint $table) {
            $table->dateTime('ends_at')->nullable()->after('scheduled_at');
            $table->index(['staff_id', 'scheduled_at', 'ends_at'], 'bookings_staff_time_range_index');
        });

        // Backfill from each booking's service duration so existing rows
        // aren't left with a null ends_at (conflict checks treat null as
        // "unknown duration" and skip the overlap comparison otherwise).
        if (DB::getDriverName() === 'sqlite') {
            DB::statement(
                "UPDATE bookings
                 SET ends_at = datetime(scheduled_at, '+' || (SELECT duration_minutes FROM services WHERE services.id = bookings.service_id) || ' minutes')
                 WHERE ends_at IS NULL",
            );

            return;
        }

        DB::statement(
            'UPDATE bookings b
             INNER JOIN services s ON s.id = b.service_id
             SET b.ends_at = DATE_ADD(b.scheduled_at, INTERVAL s.duration_minutes MINUTE)
             WHERE b.ends_at IS NULL',
        );
    }

    public function down(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->dropIndex('bookings_staff_time_range_index');
            $table->dropColumn('ends_at');
        });

        DB::statement("UPDATE bookings SET status = 'cancelled' WHERE status = 'no_show'");

        if (DB::getDriverName() === 'sqlite') {
            Schema::table('bookings', function (Blueprint $table) {
                $table->enum('status', ['pending', 'approved', 'rejected', 'completed', 'cancelled'])->default('pending')->change();
            });
        } else {
            DB::statement("ALTER TABLE bookings MODIFY status ENUM('pending','approved','rejected','completed','cancelled') NOT NULL DEFAULT 'pending'");
        }
    }
};
