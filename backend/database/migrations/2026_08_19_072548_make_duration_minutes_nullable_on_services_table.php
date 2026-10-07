<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Duration is now optional (not every deal/package has a fixed length) —
 * raw MODIFY instead of Schema::table()->change() to avoid a doctrine/dbal
 * dependency this project doesn't otherwise need. The column keeps its
 * DEFAULT 60 for any code path that inserts without specifying it; the
 * application-level fallback for scheduling math lives in
 * Service::durationForScheduling(), not here.
 *
 * SQLite (the test suite's driver) has no MODIFY — there the native
 * schema-builder change() is used instead, which needs no dbal either.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'sqlite') {
            Schema::table('services', function (Blueprint $table) {
                $table->unsignedSmallInteger('duration_minutes')->nullable()->default(60)->change();
            });

            return;
        }

        DB::statement('ALTER TABLE services MODIFY duration_minutes SMALLINT UNSIGNED NULL DEFAULT 60');
    }

    public function down(): void
    {
        DB::statement('UPDATE services SET duration_minutes = 60 WHERE duration_minutes IS NULL');

        if (DB::getDriverName() === 'sqlite') {
            Schema::table('services', function (Blueprint $table) {
                $table->unsignedSmallInteger('duration_minutes')->default(60)->change();
            });

            return;
        }

        DB::statement('ALTER TABLE services MODIFY duration_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 60');
    }
};
