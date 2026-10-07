<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('services', function (Blueprint $table) {
            // Nullable: the existing homepage-teaser services predate the
            // Ladies/Gents price guide and aren't part of either menu, so
            // they simply have no gender rather than a forced default.
            $table->enum('gender', ['male', 'female'])->nullable()->after('category');
            $table->index(['status', 'gender']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->dropIndex(['status', 'gender']);
            $table->dropColumn('gender');
        });
    }
};
