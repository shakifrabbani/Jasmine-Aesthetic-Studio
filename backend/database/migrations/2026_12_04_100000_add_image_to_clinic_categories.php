<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** A picture for each clinic treatment category: the till's category tile. Adds one nullable column. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clinic_categories', function (Blueprint $table): void {
            $table->string('image_path')->nullable()->after('description');
        });
    }

    public function down(): void
    {
        Schema::table('clinic_categories', fn (Blueprint $table) => $table->dropColumn('image_path'));
    }
};
