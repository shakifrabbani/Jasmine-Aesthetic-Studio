<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * Whether the public website shows the prices of services and deals. The
 * salon may prefer to quote at the appointment: with this off, the website
 * lists services and deals without a price (the Services page, the home
 * section, the Deals page and the booking form). Memberships, the till and
 * the admin panel are not affected. On by default — every existing site
 * keeps showing its prices until the Super Admin turns it off.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('website_settings', function (Blueprint $table) {
            $table->boolean('show_service_prices')->default(true)->after('maintenance_mode');
        });
    }

    public function down(): void
    {
        Schema::table('website_settings', function (Blueprint $table) {
            $table->dropColumn('show_service_prices');
        });
    }
};
