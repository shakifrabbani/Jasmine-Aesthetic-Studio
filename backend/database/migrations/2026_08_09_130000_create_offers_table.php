<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('offers', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('name');
            $table->string('slug')->unique();
            $table->text('description')->nullable();
            $table->string('discount_type', 20);
            $table->decimal('discount_value', 10, 2);
            $table->dateTime('starts_at');
            $table->dateTime('ends_at');
            $table->string('banner_image_path')->nullable();
            $table->string('thumbnail_path')->nullable();
            $table->string('coupon_code', 50)->nullable();
            $table->unsignedInteger('usage_limit')->nullable();
            $table->unsignedInteger('usage_count')->default(0);
            $table->decimal('min_order_value', 10, 2)->nullable();
            // Admin's manual on/off switch — independent of starts_at/ends_at.
            // An offer inside its date window but set to inactive must never
            // read as "Active"; see OfferResource's computed `availability`.
            $table->string('status', 20)->default('active');
            $table->boolean('is_featured')->default(false);
            $table->unsignedInteger('display_order')->default(0);
            $table->string('cta_text')->nullable();
            $table->string('cta_url')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index('status');
            $table->index(['starts_at', 'ends_at']);
        });

        // Empty = applies to all services, by convention (documented on
        // OfferResource / the applicable_services field).
        Schema::create('offer_service', function (Blueprint $table) {
            $table->foreignId('offer_id')->constrained()->cascadeOnDelete();
            $table->foreignId('service_id')->constrained()->cascadeOnDelete();
            $table->primary(['offer_id', 'service_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('offer_service');
        Schema::dropIfExists('offers');
    }
};
