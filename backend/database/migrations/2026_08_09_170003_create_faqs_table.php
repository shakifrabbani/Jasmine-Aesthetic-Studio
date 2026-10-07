<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('faqs', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('question');
            $table->text('answer');
            // Free-text, same reasoning as gallery.category before this
            // module's enum tightening — no dedicated "FAQ Categories"
            // section was asked for, so there's nothing to link to.
            $table->string('category')->nullable();
            $table->unsignedInteger('display_order')->default(0);
            $table->string('status', 20)->default('published');
            $table->boolean('is_featured')->default(false);
            $table->timestamps();
            $table->softDeletes();

            $table->index('status');
            $table->index('display_order');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('faqs');
    }
};
