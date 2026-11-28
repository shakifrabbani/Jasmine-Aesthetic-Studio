<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Pricing beyond one fixed number, for both businesses (see App\Support\Pricing):
 * a price range, a price per option (hair length), a price on request, a note,
 * and a flag for prices still to be confirmed. Plus the clinic's own treatment
 * categories, as the studio has its menu categories.
 *
 * Only adds tables and nullable / defaulted columns: existing services,
 * treatments, bills and bookings are untouched.
 */
return new class extends Migration
{
    public function up(): void
    {
        // ---- The studio's menu
        Schema::table('services', function (Blueprint $table): void {
            $table->string('price_type', 20)->default('fixed')->after('discount_price');
            $table->decimal('max_price', 10, 2)->nullable()->after('price_type');
            $table->json('price_options')->nullable()->after('max_price');
            $table->string('price_note')->nullable()->after('price_options');
            $table->boolean('price_to_confirm')->default(false)->after('price_note');
            $table->unsignedInteger('display_order')->default(0)->after('is_featured');
        });
        Schema::table('categories', function (Blueprint $table): void {
            $table->text('description')->nullable()->after('slug');
        });

        // ---- The clinic's treatments
        Schema::create('clinic_categories', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('name');
            $table->text('description')->nullable();
            $table->unsignedInteger('display_order')->default(0);
            $table->string('status', 20)->default('active');
            $table->timestamps();
            $table->softDeletes();
        });
        Schema::table('clinic_treatments', function (Blueprint $table): void {
            $table->foreignId('category_id')->nullable()->after('category')->constrained('clinic_categories')->nullOnDelete();
            $table->string('price_type', 20)->default('fixed')->after('price');
            $table->decimal('max_price', 12, 2)->nullable()->after('price_type');
            $table->json('price_options')->nullable()->after('max_price');
            $table->string('price_note')->nullable()->after('price_options');
            $table->boolean('price_to_confirm')->default(false)->after('price_note');
            $table->boolean('is_featured')->default(false)->after('show_on_website');
        });

        // Categories the clinic already typed by name become category records.
        $names = DB::table('clinic_treatments')->whereNotNull('category')->where('category', '!=', '')->distinct()->pluck('category');
        foreach ($names as $order => $name) {
            $id = DB::table('clinic_categories')->insertGetId([
                'uuid' => (string) Illuminate\Support\Str::uuid(), 'name' => $name, 'display_order' => $order,
                'status' => 'active', 'created_at' => now(), 'updated_at' => now(),
            ]);
            DB::table('clinic_treatments')->where('category', $name)->update(['category_id' => $id]);
        }
    }

    public function down(): void
    {
        Schema::table('clinic_treatments', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('category_id');
            $table->dropColumn(['price_type', 'max_price', 'price_options', 'price_note', 'price_to_confirm', 'is_featured']);
        });
        Schema::dropIfExists('clinic_categories');
        Schema::table('categories', fn (Blueprint $table) => $table->dropColumn('description'));
        Schema::table('services', fn (Blueprint $table) => $table->dropColumn(['price_type', 'max_price', 'price_options', 'price_note', 'price_to_confirm', 'display_order']));
    }
};
