<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Medicines on a doctor's prescription, so the counter can dispense them from
 * the till, and the cost behind each sale and each restock, so the clinic's
 * medicine accounts add up (sales, their cost, the margin, purchases).
 * Adds one table and nullable columns only; nothing existing changes.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clinic_prescription_items', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('consultation_id')->constrained('clinic_consultations')->cascadeOnDelete();
            $table->foreignId('patient_id')->constrained('clinic_patients')->cascadeOnDelete();
            // The clinic's own medicine, or null for one written by name (bought elsewhere).
            $table->foreignId('product_id')->nullable()->constrained('clinic_products')->nullOnDelete();
            $table->string('name');
            $table->unsignedInteger('quantity');
            $table->string('dosage')->nullable();
            $table->unsignedInteger('dispensed_quantity')->default(0);
            $table->timestamps();
            $table->index(['patient_id', 'product_id']);
        });

        Schema::table('clinic_invoice_items', function (Blueprint $table): void {
            // What one cost the clinic when it was sold (the product's cost price then).
            $table->decimal('unit_cost', 12, 2)->nullable()->after('unit_price');
            $table->foreignId('prescription_item_id')->nullable()->after('package_id')->constrained('clinic_prescription_items')->nullOnDelete();
        });

        Schema::table('clinic_stock_movements', function (Blueprint $table): void {
            // What one cost on a restock (a purchase), when it was entered.
            $table->decimal('unit_cost', 12, 2)->nullable()->after('balance');
        });
    }

    public function down(): void
    {
        Schema::table('clinic_stock_movements', fn (Blueprint $table) => $table->dropColumn('unit_cost'));
        Schema::table('clinic_invoice_items', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('prescription_item_id');
            $table->dropColumn('unit_cost');
        });
        Schema::dropIfExists('clinic_prescription_items');
    }
};
