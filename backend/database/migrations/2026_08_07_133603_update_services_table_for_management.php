<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->string('slug')->nullable()->after('name');
            $table->decimal('discount_price', 10, 2)->nullable()->after('price');
            $table->boolean('is_featured')->default(false)->after('is_active');
            $table->string('meta_title')->nullable()->after('is_featured');
            $table->string('meta_description', 500)->nullable()->after('meta_title');
            // Superseded by the richer `status` enum below — draft/published
            // carries the same "visible on the public site" meaning `is_active`
            // did, plus a third state for content not ready to publish yet.
            $table->string('status', 20)->default('draft')->after('meta_description');
        });

        // Backfill status from the column it replaces before dropping it, so
        // existing rows don't silently revert to "draft".
        DB::table('services')->where('is_active', true)->update(['status' => 'published']);
        DB::table('services')->where('is_active', false)->update(['status' => 'archived']);

        Schema::table('services', function (Blueprint $table) {
            $table->dropIndex(['is_active', 'category']);
            $table->dropColumn('is_active');

            $table->unique('slug');
            $table->index(['status', 'category']);
            $table->index('is_featured');
        });
    }

    public function down(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->boolean('is_active')->default(true)->after('image_path');
        });

        DB::table('services')->where('status', 'published')->update(['is_active' => true]);
        DB::table('services')->where('status', '!=', 'published')->update(['is_active' => false]);

        Schema::table('services', function (Blueprint $table) {
            $table->dropUnique(['slug']);
            $table->dropIndex(['status', 'category']);
            $table->dropIndex(['is_featured']);
            $table->dropColumn(['slug', 'discount_price', 'is_featured', 'meta_title', 'meta_description', 'status']);
            $table->index(['is_active', 'category']);
        });
    }
};
