<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** The clinic's social profiles ({facebook, instagram, tiktok, youtube}), for its website. Adds one nullable column. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clinic_settings', function (Blueprint $table): void {
            $table->json('social_links')->nullable()->after('business_hours');
        });
    }

    public function down(): void
    {
        Schema::table('clinic_settings', fn (Blueprint $table) => $table->dropColumn('social_links'));
    }
};
