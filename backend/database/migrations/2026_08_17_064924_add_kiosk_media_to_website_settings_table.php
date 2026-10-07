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
        Schema::table('website_settings', function (Blueprint $table) {
            // The desktop kiosk app's idle-screen media — one photo or video,
            // admin-replaceable. Type is stored rather than sniffed from the
            // path each time so the resource/frontend can pick <img> vs
            // <video> without a round-trip.
            $table->string('kiosk_media_path')->nullable()->after('favicon_path');
            $table->enum('kiosk_media_type', ['image', 'video'])->nullable()->after('kiosk_media_path');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('website_settings', function (Blueprint $table) {
            $table->dropColumn(['kiosk_media_path', 'kiosk_media_type']);
        });
    }
};
