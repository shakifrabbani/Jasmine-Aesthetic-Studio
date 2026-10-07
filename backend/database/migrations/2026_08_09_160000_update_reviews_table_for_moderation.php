<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('reviews', function (Blueprint $table) {
            $table->text('admin_reply')->nullable()->after('status');
            $table->dateTime('replied_at')->nullable()->after('admin_reply');
            // Reviews only ever got hard-deleted before this — Restore is a
            // newly-requested capability that needs this to exist.
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::table('reviews', function (Blueprint $table) {
            $table->dropSoftDeletes();
            $table->dropColumn(['admin_reply', 'replied_at']);
        });
    }
};
