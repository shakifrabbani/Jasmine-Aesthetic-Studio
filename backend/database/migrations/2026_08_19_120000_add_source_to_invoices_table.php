<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            // 'admin' (raised from the admin panel/appointments) vs 'kiosk'
            // (the desktop app's immediate-checkout flow) — lets the Kiosk
            // App admin section show only sales that came through the till.
            $table->string('source', 20)->default('admin')->after('booking_id');
            $table->index('source');
        });
    }

    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropIndex(['source']);
            $table->dropColumn('source');
        });
    }
};
