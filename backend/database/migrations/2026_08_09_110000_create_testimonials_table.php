<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('testimonials', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('customer_id')->constrained()->cascadeOnDelete();
            $table->text('content');
            // A dedicated photo for the testimonial itself — customers don't
            // have a photo column of their own in this app (only staff do),
            // so this isn't a duplicate of anything on the customer record.
            $table->string('image_path')->nullable();
            $table->unsignedTinyInteger('rating');
            $table->boolean('is_featured')->default(false);
            $table->string('status', 20)->default('pending');
            $table->timestamps();
            $table->softDeletes();

            $table->index('status');
            $table->index('is_featured');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('testimonials');
    }
};
