<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('customers', function (Blueprint $table) {
            $table->string('profile_image_path')->nullable()->after('email');
            $table->date('date_of_birth')->nullable()->after('profile_image_path');
            $table->string('gender', 20)->nullable()->after('date_of_birth');
            $table->string('address')->nullable()->after('gender');
            $table->string('city')->nullable()->after('address');
            $table->string('status', 20)->default('active')->after('reward_points');
        });
    }

    public function down(): void
    {
        Schema::table('customers', function (Blueprint $table) {
            $table->dropColumn(['profile_image_path', 'date_of_birth', 'gender', 'address', 'city', 'status']);
        });
    }
};
