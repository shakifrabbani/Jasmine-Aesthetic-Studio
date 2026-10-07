<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('testimonials', function (Blueprint $table) {
            // e.g. "Regular Client" / "CEO, Acme Co." — shown under the
            // customer's name on the public site, independent of anything
            // on the Customer record itself.
            $table->string('position')->nullable()->after('rating');
            $table->unsignedInteger('display_order')->default(0)->after('is_featured');
            // Separate from `status` (moderation: pending/approved/rejected)
            // — a testimonial can be approved but still held back from the
            // live site until an admin explicitly publishes it.
            $table->boolean('is_published')->default(false)->after('display_order');

            $table->index('display_order');
        });
    }

    public function down(): void
    {
        Schema::table('testimonials', function (Blueprint $table) {
            $table->dropColumn(['position', 'display_order', 'is_published']);
        });
    }
};
