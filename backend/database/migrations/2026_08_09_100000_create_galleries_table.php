<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('galleries', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('title');
            $table->text('description')->nullable();
            // Free-text, deliberately not a category_id FK — same reasoning
            // as services.category (see Module 5 in the README): the
            // categories table was purpose-built for the Services catalogue,
            // and a gallery's taxonomy ("Before/After", "Salon Interior", ...)
            // is a different concept, not a subset of service categories.
            $table->string('category');
            $table->string('image_path');
            $table->boolean('is_featured')->default(false);
            $table->string('status', 20)->default('draft');
            $table->timestamps();
            $table->softDeletes();

            $table->index('status');
            $table->index('category');
            $table->index('is_featured');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('galleries');
    }
};
