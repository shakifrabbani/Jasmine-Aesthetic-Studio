<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('galleries', function (Blueprint $table) {
            $table->string('alt_text')->nullable()->after('title');
            $table->string('caption')->nullable()->after('description');
            $table->unsignedInteger('display_order')->default(0)->after('is_featured');

            $table->index('display_order');
        });

        // `category` was free-text (Module 9) — the table is empty in
        // practice (no real content depends on the old values), so this
        // module's fixed 8-value list (see GalleryCategory) is enforced at
        // the validation/cast layer only; the column itself stays a plain
        // string, no schema change needed for that part.
    }

    public function down(): void
    {
        Schema::table('galleries', function (Blueprint $table) {
            $table->dropIndex(['display_order']);
            $table->dropColumn(['alt_text', 'caption', 'display_order']);
        });
    }
};
