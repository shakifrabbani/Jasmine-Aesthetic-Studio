<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invoice_items', function (Blueprint $table) {
            // Optional link back to the service/deal a line was rung up from.
            // Nullable because a line can still be pure free text (an ad-hoc
            // charge), and nullOnDelete so removing a service never deletes
            // historical invoice lines — the description/price snapshot on the
            // row stays intact, it just loses the live link.
            $table->foreignId('service_id')->nullable()->after('invoice_id')
                ->constrained()->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('invoice_items', function (Blueprint $table) {
            $table->dropConstrainedForeignId('service_id');
        });
    }
};
