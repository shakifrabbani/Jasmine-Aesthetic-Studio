<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * users.pos_clinic: this POS login may also bill the skin clinic from the
 * desktop app (the studio and the clinic share one counter). Only the Super
 * Admin turns it on; off for every existing login.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->boolean('pos_clinic')->default(false)->after('pos_tab_limit');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn('pos_clinic');
        });
    }
};
