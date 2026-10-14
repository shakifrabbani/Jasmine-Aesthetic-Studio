<?php

declare(strict_types=1);

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

/** The one-off backfill in 2026_10_14_100000_link_services_to_categories, on data shaped like the live menu before it. */
class LinkServicesToCategoriesMigrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_existing_services_are_linked_and_unknown_categories_become_drafts(): void
    {
        $migration = require database_path('migrations/2026_10_14_100000_link_services_to_categories.php');
        $migration->down();

        foreach (['Add-Ons', 'Massage', 'Nail Extensions', 'Bridal Makeup'] as $name) {
            DB::table('categories')->insert(['uuid' => (string) Str::uuid(), 'name' => $name, 'slug' => Str::slug($name), 'status' => 'published', 'created_at' => now(), 'updated_at' => now()]);
        }
        $service = fn (string $name, string $category, bool $deleted = false) => DB::table('services')->insert([
            'uuid' => (string) Str::uuid(), 'name' => $name, 'slug' => Str::slug($name), 'category' => $category,
            'price' => 1000, 'status' => 'published', 'created_at' => now(), 'updated_at' => now(),
            'deleted_at' => $deleted ? now() : null,
        ]);
        // Old demo menus: only deleted services carry these names.
        $service('Old Gel Overlay', 'Gel Polish', deleted: true);
        $service('Old Nail Art', 'Nail Art', deleted: true);
        $service('Nail Art 1 Finger', 'Add-Ons');
        $service('Head Massage', 'massage ');
        $service('Classic Manicure', 'Manicures');
        $service('Spa Manicure', 'Manicures');
        $service('Bridal Package', 'Deals & Packages');

        $migration->up();

        $categoryOf = fn (string $service) => DB::table('services')->join('categories', 'categories.id', '=', 'services.category_id')
            ->where('services.name', $service)->first(['categories.name', 'categories.status', 'services.category']);

        $this->assertSame('Add-Ons', $categoryOf('Nail Art 1 Finger')->name);
        $this->assertSame('Massage', $categoryOf('Head Massage')->category, 'the service takes the category\'s own spelling');

        $manicures = $categoryOf('Classic Manicure');
        $this->assertSame(['Manicures', 'draft'], [$manicures->name, $manicures->status], 'kept, but off the menus until the admin decides');
        $this->assertSame('Manicures', $categoryOf('Spa Manicure')->name);
        $this->assertSame(1, DB::table('categories')->where('name', 'Manicures')->count());

        $this->assertNull(DB::table('services')->where('name', 'Bridal Package')->value('category_id'));

        // Names only deleted services carry earn no category, and those rows are left as they were.
        $this->assertSame(0, DB::table('categories')->whereIn('name', ['Gel Polish', 'Nail Art'])->count());
        $this->assertNull(DB::table('services')->where('name', 'Old Nail Art')->value('category_id'));
        $this->assertSame('Nail Art', DB::table('services')->where('name', 'Old Nail Art')->value('category'));

        $this->assertSame(
            ['Nail Extensions', 'Add-Ons', 'Massage', 'Bridal Makeup', 'Manicures'],
            DB::table('categories')->orderBy('display_order')->pluck('name')->all(),
            'the till\'s order first, then the rest alphabetically',
        );
    }
}
