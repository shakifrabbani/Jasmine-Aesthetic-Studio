<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('customers', function (Blueprint $table) {
            $table->string('membership_tier', 20)->default('none')->after('notes');
            $table->unsignedInteger('reward_points')->default(0)->after('membership_tier');

            $table->index('membership_tier');
        });
    }

    public function down(): void
    {
        Schema::table('customers', function (Blueprint $table) {
            $table->dropIndex(['membership_tier']);
            $table->dropColumn(['membership_tier', 'reward_points']);
        });
    }
};
