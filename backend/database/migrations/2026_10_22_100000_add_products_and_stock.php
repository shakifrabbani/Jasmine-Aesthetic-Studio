<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * Products: things the salon sells over the counter (a nail stone at 50
 * rupees, a polish bottle…) next to its services and deals. A product belongs
 * to ONE branch — its price and its stock are that branch's — and is added
 * by the Super Admin (for any branch) or that branch's own admin.
 *
 * - products.stock_quantity is the units on the shelf; a sale takes units off
 *   and a void gives them back. `track_stock` = false for something sold
 *   without counting it.
 * - product_stock_movements is the ledger behind that number: every change,
 *   with who made it and the bill it belongs to.
 * - invoice_items.product_id links a bill line to the product it sold, so a
 *   void knows what to put back. The line keeps its own description and
 *   price, so the bill reads the same whatever happens to the product.
 *
 * Additive: nothing existing changes.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            // restrict: a branch with products can't be hard-deleted out from
            // under them (BranchService refuses that case; the operator
            // commands remove a branch's products first).
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->string('name');
            $table->string('sku', 64)->nullable();
            $table->text('description')->nullable();
            $table->decimal('price', 10, 2);
            $table->boolean('track_stock')->default(true);
            $table->integer('stock_quantity')->default(0);
            // Flag "low" at or below this many; null = the app default.
            $table->unsignedInteger('low_stock_threshold')->nullable();
            $table->string('image_path')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->softDeletes();

            $table->index(['branch_id', 'is_active']);
            $table->index(['branch_id', 'name']);
        });

        Schema::create('product_stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained('products')->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->string('type', 20);
            // Signed: + puts units on the shelf, - takes them off.
            $table->integer('quantity_change');
            $table->integer('balance_after');
            $table->foreignId('invoice_id')->nullable()->constrained('invoices')->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('note', 255)->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['product_id', 'created_at']);
            $table->index(['invoice_id', 'type']);
        });

        Schema::table('invoice_items', function (Blueprint $table) {
            $table->foreignId('product_id')->nullable()->after('service_id')->constrained('products')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('invoice_items', function (Blueprint $table) {
            $table->dropConstrainedForeignId('product_id');
        });

        Schema::dropIfExists('product_stock_movements');
        Schema::dropIfExists('products');
    }
};
