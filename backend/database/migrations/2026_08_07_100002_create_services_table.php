<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('services', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('name');
            $table->string('category')->nullable();
            $table->text('description')->nullable();
            // The catalogue price. A booking snapshots its own copy of this at
            // booking time (see bookings.price), so raising a price later never
            // rewrites historical revenue.
            $table->decimal('price', 10, 2);
            $table->unsignedSmallInteger('duration_minutes')->default(60);
            $table->string('image_path')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->softDeletes();

            $table->index(['is_active', 'category']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('services');
    }
};
