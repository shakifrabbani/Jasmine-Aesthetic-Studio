<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('branches', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('name');
            // Short uppercase code (e.g. "GUL") — prefixes every invoice
            // number the branch issues (GUL-2026-00001), so it's fixed once
            // the branch is created; see BranchService::update().
            $table->string('code', 10)->unique();
            $table->string('slug')->unique();
            $table->string('phone', 32)->nullable();
            $table->string('email')->nullable();
            $table->string('address')->nullable();
            $table->string('city', 100)->nullable();
            $table->string('map_url', 1000)->nullable();
            // Same shape as website_settings.business_hours; null means "use
            // the salon-wide hours from Website Settings".
            $table->json('business_hours')->nullable();
            $table->string('receipt_footer', 500)->nullable();
            $table->string('status', 20)->default('active');
            $table->unsignedInteger('display_order')->default(0);
            $table->timestamps();
            $table->softDeletes();

            $table->index(['status', 'display_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('branches');
    }
};
