<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The clinic website's gallery: photos and videos of the clinic, its team and
 * its events, shown to everyone. Not patients' before-and-after photos, which
 * stay private in clinic_photos.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clinic_gallery_items', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->timestamps();
            $table->softDeletes();
            $table->string('kind', 10)->default('photo')->index(); // photo | video
            $table->string('title')->nullable();
            $table->string('media_path');
            // A still for a video: its tile on the website before it plays.
            $table->string('poster_path')->nullable();
            $table->boolean('show_on_website')->default(true);
            $table->unsignedInteger('display_order')->default(0)->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('clinic_gallery_items');
    }
};
