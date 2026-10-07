<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * One row per homepage section that needs display config (services,
     * team, gallery, testimonials, pricing) — a fixed, seeded set keyed by
     * `section_key`, not an open-ended list an admin creates/deletes.
     * `display_order` here orders the SECTIONS on the page; the individual
     * items within each section (a service, a staff member, ...) keep
     * their own pre-existing `display_order` column.
     */
    public function up(): void
    {
        Schema::create('homepage_sections', function (Blueprint $table) {
            $table->id();
            $table->string('section_key', 30)->unique();
            $table->string('title')->nullable();
            $table->text('description')->nullable();
            $table->string('button_text')->nullable();
            $table->unsignedInteger('item_count')->default(6);
            $table->unsignedInteger('display_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('homepage_sections');
    }
};
