<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * The clinic pharmacy, done properly:
 * - a medicine's details (generic name, brand, strength, form, barcode…) and its base unit;
 * - its packs (strip, box, bottle…): how many base units each holds and its own price;
 * - suppliers, purchase invoices (received into batches), supplier payments and purchase returns;
 * - batches: each with its own stock and expiry, sold first-expiry-first-out;
 * - which batches each sale came from, and sales returns by item and quantity.
 *
 * Every stock figure stays in base units. Bills, purchases, prescriptions and stock movements keep the
 * unit and conversion used at the time, so changing a medicine's packs or prices never rewrites history.
 *
 * New tables and nullable / defaulted columns only. Existing stock becomes one "OPENING" batch per item
 * (with the item's expiry and cost), and existing medicines are flagged for their packs to be set up:
 * nothing is guessed.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clinic_products', function (Blueprint $table): void {
            $table->string('generic_name')->nullable()->after('name');
            $table->string('brand', 120)->nullable()->after('generic_name');
            $table->string('manufacturer', 120)->nullable()->after('brand');
            $table->string('strength', 60)->nullable()->after('manufacturer');
            $table->string('dosage_form', 40)->nullable()->after('strength');
            $table->string('barcode', 64)->nullable()->after('sku')->index();
            $table->text('description')->nullable()->after('category');
            // What one unit of stock is: tablet, capsule, ml, tube, bottle, sachet… `price` and `cost_price` are per base unit.
            $table->string('base_unit', 30)->default('unit')->after('description');
            $table->decimal('mrp', 12, 2)->nullable()->after('cost_price');
            $table->decimal('min_price', 12, 2)->nullable()->after('mrp');
            $table->decimal('tax_percent', 5, 2)->default(0)->after('min_price');
            // Existing items whose packs nobody has set up yet.
            $table->boolean('needs_packaging_review')->default(false)->after('status');
        });

        Schema::create('clinic_product_units', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('product_id')->constrained('clinic_products')->cascadeOnDelete();
            $table->string('name', 40);
            $table->unsignedInteger('base_quantity');
            // Selling price of one pack; null = not sold in this pack (bought in it only).
            $table->decimal('price', 12, 2)->nullable();
            $table->decimal('cost_price', 12, 2)->nullable();
            $table->boolean('is_purchase_unit')->default(false);
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();
            $table->softDeletes();
            $table->index(['product_id', 'sort_order']);
        });

        Schema::create('clinic_product_price_history', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('product_id')->constrained('clinic_products')->cascadeOnDelete();
            $table->string('unit_name', 40);
            $table->unsignedInteger('base_quantity');
            $table->decimal('old_price', 12, 2)->nullable();
            $table->decimal('new_price', 12, 2)->nullable();
            $table->decimal('old_cost', 12, 2)->nullable();
            $table->decimal('new_cost', 12, 2)->nullable();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('changed_at')->useCurrent();
        });

        Schema::create('clinic_suppliers', function (Blueprint $table): void {
            $this->base($table);
            $table->string('name');
            $table->string('contact_person', 120)->nullable();
            $table->string('phone', 40)->nullable();
            $table->string('email')->nullable();
            $table->string('address')->nullable();
            $table->decimal('opening_balance', 12, 2)->default(0);
            $table->text('notes')->nullable();
            $table->string('status', 20)->default('active');
        });

        Schema::create('clinic_purchases', function (Blueprint $table): void {
            $this->base($table);
            $table->string('number', 30)->nullable()->unique();
            $table->foreignId('supplier_id')->constrained('clinic_suppliers');
            $table->string('supplier_invoice_no', 60)->nullable();
            $table->date('purchased_on')->index();
            $table->decimal('subtotal', 12, 2)->default(0);
            $table->decimal('discount', 12, 2)->default(0);
            $table->decimal('tax', 12, 2)->default(0);
            $table->decimal('total', 12, 2)->default(0);
            $table->decimal('returned_amount', 12, 2)->default(0);
            $table->decimal('paid_amount', 12, 2)->default(0);
            $table->text('notes')->nullable();
            $table->string('idempotency_key', 64)->nullable()->unique();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
        });

        Schema::create('clinic_batches', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('product_id')->constrained('clinic_products')->cascadeOnDelete();
            $table->foreignId('supplier_id')->nullable()->constrained('clinic_suppliers')->nullOnDelete();
            $table->string('batch_number', 60);
            $table->date('manufactured_on')->nullable();
            $table->date('expires_on')->nullable();
            $table->unsignedInteger('received_quantity')->default(0);
            // What is left, in base units. Never below zero.
            $table->unsignedInteger('quantity')->default(0);
            $table->decimal('cost_per_base', 12, 4)->nullable();
            $table->timestamps();
            $table->index(['product_id', 'expires_on']);
        });

        Schema::create('clinic_purchase_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('purchase_id')->constrained('clinic_purchases')->cascadeOnDelete();
            $table->foreignId('product_id')->constrained('clinic_products');
            $table->foreignId('batch_id')->nullable()->constrained('clinic_batches')->nullOnDelete();
            $table->string('unit_name', 40);
            $table->unsignedInteger('unit_base_quantity');
            $table->unsignedInteger('packages');
            $table->unsignedInteger('base_quantity');
            $table->decimal('price_per_package', 12, 2);
            $table->decimal('discount', 12, 2)->default(0);
            $table->decimal('tax', 12, 2)->default(0);
            $table->decimal('amount', 12, 2);
            $table->decimal('cost_per_base', 12, 4);
            $table->string('batch_number', 60);
            $table->date('manufactured_on')->nullable();
            $table->date('expires_on')->nullable();
            $table->unsignedInteger('returned_base_quantity')->default(0);
            $table->timestamps();
        });

        Schema::create('clinic_supplier_payments', function (Blueprint $table): void {
            $this->base($table);
            $table->foreignId('supplier_id')->constrained('clinic_suppliers');
            $table->foreignId('purchase_id')->nullable()->constrained('clinic_purchases')->nullOnDelete();
            $table->decimal('amount', 12, 2);
            $table->string('method', 20);
            $table->string('reference')->nullable();
            $table->date('paid_on');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
        });

        Schema::create('clinic_purchase_returns', function (Blueprint $table): void {
            $this->base($table);
            $table->string('number', 30)->nullable()->unique();
            $table->foreignId('purchase_id')->constrained('clinic_purchases');
            $table->foreignId('supplier_id')->constrained('clinic_suppliers');
            $table->date('returned_on');
            $table->decimal('total', 12, 2)->default(0);
            $table->string('reason');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
        });

        Schema::create('clinic_purchase_return_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('purchase_return_id')->constrained('clinic_purchase_returns')->cascadeOnDelete();
            $table->foreignId('purchase_item_id')->constrained('clinic_purchase_items');
            $table->foreignId('batch_id')->nullable()->constrained('clinic_batches')->nullOnDelete();
            $table->unsignedInteger('base_quantity');
            $table->decimal('amount', 12, 2);
            $table->timestamps();
        });

        Schema::table('clinic_invoice_items', function (Blueprint $table): void {
            // The pack sold (null = the base unit) and how many base units it held then.
            $table->string('unit_name', 40)->nullable()->after('quantity');
            $table->unsignedInteger('unit_base_quantity')->default(1)->after('unit_name');
            $table->unsignedInteger('base_quantity')->nullable()->after('unit_base_quantity');
            $table->decimal('tax_amount', 12, 2)->default(0)->after('amount');
            $table->unsignedInteger('returned_quantity')->default(0)->after('tax_amount');
        });

        Schema::table('clinic_invoices', function (Blueprint $table): void {
            $table->decimal('tax', 12, 2)->default(0)->after('discount');
            $table->decimal('returned_amount', 12, 2)->default(0)->after('total');
        });

        // Which batches each sold line came from (first expiry, first out), to return to the right one.
        Schema::create('clinic_invoice_item_batches', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('invoice_item_id')->constrained('clinic_invoice_items')->cascadeOnDelete();
            $table->foreignId('batch_id')->constrained('clinic_batches');
            $table->unsignedInteger('base_quantity');
            $table->decimal('cost_per_base', 12, 4)->nullable();
            $table->unsignedInteger('returned_base_quantity')->default(0);
        });

        Schema::create('clinic_sales_returns', function (Blueprint $table): void {
            $this->base($table);
            $table->string('number', 30)->nullable()->unique();
            $table->foreignId('invoice_id')->constrained('clinic_invoices');
            $table->decimal('total', 12, 2)->default(0);
            $table->decimal('refunded', 12, 2)->default(0);
            $table->string('method', 20)->nullable();
            $table->string('reason');
            $table->string('idempotency_key', 64)->nullable()->unique();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
        });

        Schema::create('clinic_sales_return_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('sales_return_id')->constrained('clinic_sales_returns')->cascadeOnDelete();
            $table->foreignId('invoice_item_id')->constrained('clinic_invoice_items');
            $table->unsignedInteger('quantity');
            $table->unsignedInteger('base_quantity');
            $table->decimal('amount', 12, 2);
            // resalable (back on the shelf) | opened | damaged | expired: only resalable goes back to stock.
            $table->string('condition', 20);
            $table->boolean('restocked')->default(false);
            $table->timestamps();
        });

        Schema::table('clinic_stock_movements', function (Blueprint $table): void {
            $table->foreignId('batch_id')->nullable()->after('product_id')->constrained('clinic_batches')->nullOnDelete();
            // What caused it: a purchase, a purchase return, a sales return… (sales keep invoice_id).
            $table->string('reference_type', 30)->nullable()->after('invoice_id');
            $table->unsignedBigInteger('reference_id')->nullable()->after('reference_type');
            $table->string('unit_name', 40)->nullable()->after('change');
            $table->unsignedInteger('unit_quantity')->nullable()->after('unit_name');
            $table->index(['reference_type', 'reference_id']);
        });

        Schema::table('clinic_prescription_items', function (Blueprint $table): void {
            // The pack prescribed (null = the base unit); `quantity` is in it. What is due and given is in base units.
            $table->string('unit_name', 40)->nullable()->after('quantity');
            $table->unsignedInteger('unit_base_quantity')->default(1)->after('unit_name');
            $table->unsignedInteger('base_quantity')->nullable()->after('unit_base_quantity');
        });

        // Existing data: every prescription line was in base units; existing stock becomes an OPENING batch.
        DB::table('clinic_prescription_items')->update(['base_quantity' => DB::raw('quantity')]);
        DB::table('clinic_invoice_items')->where('kind', 'product')->update(['base_quantity' => DB::raw('quantity')]);
        DB::table('clinic_products')->where('type', 'pharmacy')->whereNull('deleted_at')->update(['needs_packaging_review' => true]);
        foreach (DB::table('clinic_products')->where('stock_quantity', '>', 0)->get(['id', 'stock_quantity', 'expires_on', 'cost_price']) as $p) {
            $batchId = DB::table('clinic_batches')->insertGetId([
                'uuid' => (string) Str::uuid(), 'product_id' => $p->id, 'batch_number' => 'OPENING', 'expires_on' => $p->expires_on,
                'received_quantity' => $p->stock_quantity, 'quantity' => $p->stock_quantity, 'cost_per_base' => $p->cost_price,
                'created_at' => now(), 'updated_at' => now(),
            ]);
            DB::table('clinic_stock_movements')->where('product_id', $p->id)->whereNull('batch_id')->update(['batch_id' => $batchId]);
        }
    }

    public function down(): void
    {
        Schema::table('clinic_prescription_items', fn (Blueprint $t) => $t->dropColumn(['unit_name', 'unit_base_quantity', 'base_quantity']));
        Schema::table('clinic_stock_movements', function (Blueprint $t): void {
            $t->dropIndex(['reference_type', 'reference_id']);
            $t->dropConstrainedForeignId('batch_id');
            $t->dropColumn(['reference_type', 'reference_id', 'unit_name', 'unit_quantity']);
        });
        Schema::dropIfExists('clinic_sales_return_items');
        Schema::dropIfExists('clinic_sales_returns');
        Schema::dropIfExists('clinic_invoice_item_batches');
        Schema::table('clinic_invoices', fn (Blueprint $t) => $t->dropColumn(['tax', 'returned_amount']));
        Schema::table('clinic_invoice_items', fn (Blueprint $t) => $t->dropColumn(['unit_name', 'unit_base_quantity', 'base_quantity', 'tax_amount', 'returned_quantity']));
        Schema::dropIfExists('clinic_purchase_return_items');
        Schema::dropIfExists('clinic_purchase_returns');
        Schema::dropIfExists('clinic_supplier_payments');
        Schema::dropIfExists('clinic_purchase_items');
        Schema::dropIfExists('clinic_batches');
        Schema::dropIfExists('clinic_purchases');
        Schema::dropIfExists('clinic_suppliers');
        Schema::dropIfExists('clinic_product_price_history');
        Schema::dropIfExists('clinic_product_units');
        Schema::table('clinic_products', function (Blueprint $t): void {
            $t->dropIndex(['barcode']);
            $t->dropColumn(['generic_name', 'brand', 'manufacturer', 'strength', 'dosage_form', 'barcode', 'description', 'base_unit', 'mrp', 'min_price', 'tax_percent', 'needs_packaging_review']);
        });
    }

    private function base(Blueprint $table): void
    {
        $table->id();
        $table->uuid('uuid')->unique();
        $table->timestamps();
        $table->softDeletes();
    }
};
