<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('staff', function (Blueprint $table) {
            // "title" already held exactly this ("Senior Stylist", "Colour
            // Specialist", ...) — renamed to match the terminology this
            // module was specified with, not a new concept.
            $table->renameColumn('title', 'designation');
        });

        Schema::table('staff', function (Blueprint $table) {
            $table->unsignedTinyInteger('experience_years')->nullable()->after('designation');
            $table->decimal('salary', 10, 2)->nullable()->after('experience_years');
            $table->string('specialization')->nullable()->after('salary');
            $table->time('working_hours_start')->nullable()->after('specialization');
            $table->time('working_hours_end')->nullable()->after('working_hours_start');
            // Superseded by `status` below — see the Services migration for
            // the same pattern/reasoning. `on_leave` reflects an *approved*
            // staff_leaves row covering today; the app sets it, nothing
            // derives it live on every read.
            $table->string('status', 20)->default('active')->after('working_hours_end');
        });

        DB::table('staff')->where('is_active', true)->update(['status' => 'active']);
        DB::table('staff')->where('is_active', false)->update(['status' => 'inactive']);

        Schema::table('staff', function (Blueprint $table) {
            $table->dropIndex(['is_active']);
            $table->dropColumn('is_active');
            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::table('staff', function (Blueprint $table) {
            $table->boolean('is_active')->default(true)->after('photo_path');
        });

        DB::table('staff')->where('status', 'active')->update(['is_active' => true]);
        DB::table('staff')->where('status', '!=', 'active')->update(['is_active' => false]);

        Schema::table('staff', function (Blueprint $table) {
            $table->dropIndex(['status']);
            $table->dropColumn(['experience_years', 'salary', 'specialization', 'working_hours_start', 'working_hours_end', 'status']);
            $table->index('is_active');
        });

        Schema::table('staff', function (Blueprint $table) {
            $table->renameColumn('designation', 'title');
        });
    }
};
