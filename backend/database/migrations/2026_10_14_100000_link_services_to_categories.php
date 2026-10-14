<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * The admin's Categories become the one list every menu follows. Until now a
 * service carried only its category's name, as free text, so nothing tied it
 * to the Categories page: a service could name a category that page doesn't
 * have (and still show on the till and the website), a rename there left the
 * services under the old name, and the till kept its own copy of the order.
 *
 * - services.category_id links each service to its category. services.category
 *   stays as that category's name — kept in step by Service and
 *   CategoryService — so everything that reads the name keeps working.
 *   Deals & Packages is not a menu category and has no link.
 * - categories.display_order is the menu order, set in the admin.
 *
 * Existing rows: each service is linked to the category of the same name
 * (case and spacing ignored). A name with no category becomes a *draft*
 * category: those services leave the menus but stay listed, and manageable,
 * under Categories instead of being deleted here.
 */
return new class extends Migration
{
    private const string DEALS_CATEGORY = 'Deals & Packages';

    /** The order the till has shown the salon's categories in (its old built-in list); any other category follows alphabetically. */
    private const array TILL_ORDER = [
        'Nail Extensions', 'Gel Color & Designs', 'Add-Ons', 'Eyelash Extensions', 'Hair Services',
        'Tattoos', 'Microblading', 'Pedicure Manicure', 'Facials', 'Massage',
    ];

    public function up(): void
    {
        Schema::table('categories', function (Blueprint $table) {
            $table->unsignedInteger('display_order')->default(0)->after('status');
            $table->index('display_order');
        });

        Schema::table('services', function (Blueprint $table) {
            $table->foreignId('category_id')->nullable()->after('category')->constrained('categories')->nullOnDelete();
        });

        $this->linkServices();
        $this->orderCategories();
    }

    public function down(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->dropConstrainedForeignId('category_id');
        });

        Schema::table('categories', function (Blueprint $table) {
            $table->dropIndex(['display_order']);
            $table->dropColumn('display_order');
        });
    }

    private function linkServices(): void
    {
        $byKey = [];
        foreach (DB::table('categories')->whereNull('deleted_at')->orderBy('id')->get(['id', 'name']) as $category) {
            $byKey[$this->key($category->name)] ??= $category;
        }

        $names = DB::table('services')->whereNotNull('category')->where('category', '!=', self::DEALS_CATEGORY)->distinct()->pluck('category');

        foreach ($names as $name) {
            if (trim($name) === '') {
                continue;
            }

            $category = $byKey[$this->key($name)] ?? null;

            if ($category === null) {
                // A name only deleted services still carry (old demo menus)
                // doesn't earn a category: those rows stay as they were, and
                // get one only if somebody restores them (Service::booted()).
                if (! DB::table('services')->where('category', $name)->whereNull('deleted_at')->exists()) {
                    continue;
                }
                $category = $byKey[$this->key($name)] = $this->createDraft(trim($name));
            }

            DB::table('services')->where('category', $name)->update(['category_id' => $category->id, 'category' => $category->name]);
        }
    }

    private function createDraft(string $name): object
    {
        $base = Str::slug(str_replace('&', ' and ', $name)) ?: 'category';
        $slug = $base;
        for ($suffix = 2; DB::table('categories')->where('slug', $slug)->exists(); $suffix++) {
            $slug = "{$base}-{$suffix}";
        }

        $id = DB::table('categories')->insertGetId([
            'uuid' => (string) Str::uuid(), 'name' => $name, 'slug' => $slug, 'status' => 'draft',
            'created_at' => now(), 'updated_at' => now(),
        ]);

        return (object) ['id' => $id, 'name' => $name];
    }

    private function orderCategories(): void
    {
        $tillOrder = array_flip(array_map($this->key(...), self::TILL_ORDER));
        $next = count(self::TILL_ORDER) + 1;

        foreach (DB::table('categories')->orderBy('name')->get(['id', 'name']) as $category) {
            $position = $tillOrder[$this->key($category->name)] ?? null;
            DB::table('categories')->where('id', $category->id)->update(['display_order' => $position !== null ? $position + 1 : $next++]);
        }
    }

    private function key(string $name): string
    {
        return mb_strtolower(preg_replace('/\s+/', ' ', trim($name)));
    }
};
