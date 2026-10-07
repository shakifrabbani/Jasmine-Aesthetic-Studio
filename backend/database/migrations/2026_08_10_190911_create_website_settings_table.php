<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Singleton — one row (id=1). Also the single source of truth for the
     * public "Contact" section (phone/email/address/hours/social/maps) so
     * that data isn't duplicated between a separate contact_info table and
     * the footer.
     */
    public function up(): void
    {
        Schema::create('website_settings', function (Blueprint $table) {
            $table->id();
            $table->string('salon_name')->default("Trending Nail Bar by Layb's");
            $table->string('logo_path')->nullable();
            $table->string('favicon_path')->nullable();
            $table->string('currency', 10)->default('PKR');
            $table->string('timezone', 50)->default('Asia/Karachi');
            $table->string('language', 10)->default('en');
            $table->string('phone')->nullable();
            $table->string('email')->nullable();
            $table->string('address')->nullable();
            $table->json('business_hours')->nullable();
            $table->json('social_media')->nullable();
            $table->text('google_maps_embed')->nullable();
            $table->json('booking_settings')->nullable();
            $table->boolean('maintenance_mode')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('website_settings');
    }
};
