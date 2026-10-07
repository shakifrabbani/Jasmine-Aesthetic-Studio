<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Per-branch menus on top of the salon-wide one:
 *
 * - services.branch_id NULL  = the salon menu (Super Admin) — the website's
 *   default menu, offered at every branch;
 *   services.branch_id SET   = a service/deal only that branch offers
 *   (added by its Branch Admin). Never shown on the website's default menu.
 * - branch_service_settings  = how one branch treats a salon-menu item: its
 *   own price / sale price, or hidden there. Other branches and the website
 *   are unaffected.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('services', function (Blueprint $table) {
            // restrict: a branch with its own menu items can't be hard-deleted
            // out from under them (BranchService refuses that case anyway).
            $table->foreignId('branch_id')->nullable()->after('id')->constrained('branches')->restrictOnDelete();
        });

        Schema::create('branch_service_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->cascadeOnDelete();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();
            $table->boolean('is_hidden')->default(false);
            $table->decimal('price', 10, 2)->nullable();
            $table->decimal('discount_price', 10, 2)->nullable();
            $table->timestamps();

            $table->unique(['branch_id', 'service_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('branch_service_settings');

        Schema::table('services', function (Blueprint $table) {
            $table->dropConstrainedForeignId('branch_id');
        });
    }
};
