<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The clinic's certificates and registrations (PMDC, training, CPD), shown on
 * its website with a caption, in the order the clinic sets.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clinic_certificates', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->timestamps();
            $table->softDeletes();
            $table->string('title');
            $table->string('issuer')->nullable();
            $table->string('issued_year', 40)->nullable();
            // Whose certificate it is, when it belongs to one doctor.
            $table->foreignId('staff_id')->nullable()->constrained('clinic_staff')->nullOnDelete();
            $table->string('image_path');
            $table->boolean('show_on_website')->default(true);
            $table->unsignedInteger('display_order')->default(0)->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('clinic_certificates');
    }
};
