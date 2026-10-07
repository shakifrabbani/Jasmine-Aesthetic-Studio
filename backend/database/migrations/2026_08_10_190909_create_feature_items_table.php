<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Shared by both "About > Features" and "Why Choose Us" — the two
        // sections have near-identical shapes, distinguished by `group`
        // rather than two separate near-duplicate tables.
        Schema::create('feature_items', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('group', 20); // about | why_choose_us
            $table->string('icon')->nullable();
            $table->string('title');
            $table->text('description')->nullable();
            $table->unsignedInteger('display_order')->default(0);
            $table->string('status', 20)->default('active');
            $table->timestamps();
            $table->softDeletes();

            $table->index(['group', 'status', 'display_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('feature_items');
    }
};
