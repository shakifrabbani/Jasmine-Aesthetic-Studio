<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Singleton — one row (id=1), global/site-wide SEO defaults. */
    public function up(): void
    {
        Schema::create('seo_settings', function (Blueprint $table) {
            $table->id();
            $table->string('site_title')->nullable();
            $table->string('meta_description', 500)->nullable();
            $table->string('keywords', 500)->nullable();
            $table->string('og_image_path')->nullable();
            $table->string('favicon_path')->nullable();
            $table->text('robots_txt')->nullable();
            $table->string('google_analytics_id')->nullable();
            $table->string('google_search_console_code')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('seo_settings');
    }
};
