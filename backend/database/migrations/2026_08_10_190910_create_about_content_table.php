<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Singleton (always exactly one row, id=1) — no uuid/soft-deletes,
     * matches website_settings/seo_settings' pattern below.
     */
    public function up(): void
    {
        Schema::create('about_content', function (Blueprint $table) {
            $table->id();
            $table->string('title')->nullable();
            $table->string('subtitle')->nullable();
            $table->text('description')->nullable();
            $table->json('images')->nullable();
            $table->unsignedInteger('years_experience')->nullable();
            $table->unsignedInteger('happy_clients')->nullable();
            $table->unsignedInteger('expert_staff')->nullable();
            $table->unsignedInteger('services_count')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('about_content');
    }
};
