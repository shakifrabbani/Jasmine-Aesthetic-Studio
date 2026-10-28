<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Category;
use App\Models\Service;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The website is the Super Admin's catalogue, live: whatever they add, edit,
 * hide, restore or delete under Services / Deals / Categories shows up on
 * the public menu straight away (no waiting out the 10-minute menu cache),
 * and what they hide or draft disappears just as fast.
 */
class SuperAdminCatalogOnWebsiteTest extends TestCase
{
    use RefreshDatabase;

    private function category(string $name, array $attributes = []): Category
    {
        return Category::query()->create(array_merge(['name' => $name, 'slug' => Category::uniqueSlug($name), 'status' => 'published'], $attributes));
    }

    /** @return string[] names on the website's menu, sorted */
    private function website(): array
    {
        $names = collect($this->getJson('/api/v1/public/services')->assertOk()->json('data'))->pluck('name')->sort()->values()->all();

        return $names;
    }

    /** @return string[] */
    private function websiteCategories(): array
    {
        return collect($this->getJson('/api/v1/public/categories')->assertOk()->json('data'))->pluck('name')->all();
    }

    private function add(string $name, string $category = 'Manicure', string $status = 'published'): string
    {
        return $this->postJson('/api/v1/services', ['name' => $name, 'category' => $category, 'price' => 1500, 'status' => $status])
            ->assertCreated()->json('data.uuid');
    }

    public function test_everything_the_super_admin_publishes_is_on_the_website_and_nothing_else(): void
    {
        $this->actingAsSuperAdmin();
        $this->category('Manicure', ['display_order' => 1]);
        $this->category('Pedicure', ['display_order' => 2]);
        $this->category('Coming Soon', ['status' => 'draft']);

        $this->add('Gel Manicure');
        $this->add('Spa Pedicure', 'Pedicure');
        $this->add('Hidden Draft', 'Manicure', 'draft');
        Service::factory()->create(['name' => 'Secret Service', 'category' => 'Coming Soon', 'status' => 'published']);
        $this->add('Bridal Package', Service::DEALS_CATEGORY);

        // Published, in a published category — plus the deal. Not the draft service, not the draft category's service.
        $this->assertSame(['Bridal Package', 'Gel Manicure', 'Spa Pedicure'], $this->website());
        $this->assertSame(['Manicure', 'Pedicure'], $this->websiteCategories());
    }

    public function test_the_admin_list_and_the_website_agree_on_what_is_published(): void
    {
        $this->actingAsSuperAdmin();
        $this->category('Manicure');
        foreach (['A', 'B', 'C'] as $name) {
            $this->add("Service {$name}");
        }
        $this->add('Service D', 'Manicure', 'draft');

        $published = collect($this->getJson('/api/v1/services?per_page=100&filter[status]=published')->assertOk()->json('data'))->pluck('name')->sort()->values()->all();

        $this->assertSame($published, $this->website());
    }

    public function test_every_way_of_changing_a_service_reaches_the_website_immediately(): void
    {
        $this->actingAsSuperAdmin();
        $this->category('Manicure');
        $this->assertSame([], $this->website()); // primes the cache with an empty menu

        $uuid = $this->add('Gel Manicure');
        $this->assertSame(['Gel Manicure'], $this->website(), 'a new service');

        $this->putJson("/api/v1/services/{$uuid}", ['name' => 'Gel Manicure Deluxe', 'category' => 'Manicure', 'price' => 1800, 'status' => 'published'])->assertOk();
        $this->assertSame(['Gel Manicure Deluxe'], $this->website(), 'a rename');
        $this->assertEquals(1800, $this->getJson('/api/v1/public/services')->json('data.0.effective_price'), 'a price change');

        $this->putJson("/api/v1/services/{$uuid}", ['name' => 'Gel Manicure Deluxe', 'category' => 'Manicure', 'price' => 1800, 'status' => 'draft'])->assertOk();
        $this->assertSame([], $this->website(), 'unpublishing');

        $this->postJson('/api/v1/services/bulk-status', ['uuids' => [$uuid], 'status' => 'published'])->assertOk();
        $this->assertSame(['Gel Manicure Deluxe'], $this->website(), 'a bulk publish');

        $this->deleteJson("/api/v1/services/{$uuid}")->assertOk();
        $this->assertSame([], $this->website(), 'a delete');

        $this->postJson("/api/v1/services/{$uuid}/restore")->assertOk();
        $this->assertSame(['Gel Manicure Deluxe'], $this->website(), 'a restore');

        $this->postJson('/api/v1/services/bulk-delete', ['uuids' => [$uuid]])->assertOk();
        $this->assertSame([], $this->website(), 'a bulk delete');
    }

    public function test_every_way_of_changing_a_category_reaches_the_website_immediately(): void
    {
        $this->actingAsSuperAdmin();
        $created = $this->postJson('/api/v1/categories', ['name' => 'Nail Art', 'status' => 'published'])->assertCreated();
        $uuid = $created->json('data.uuid');
        $this->add('Chrome Powder', 'Nail Art');
        $this->assertSame(['Nail Art'], $this->websiteCategories());
        $this->assertSame(['Chrome Powder'], $this->website());

        $this->putJson("/api/v1/categories/{$uuid}", ['name' => 'Nail Art Studio', 'status' => 'published'])->assertOk();
        $this->assertSame(['Nail Art Studio'], $this->websiteCategories(), 'a rename');
        $this->assertSame('Nail Art Studio', $this->getJson('/api/v1/public/services')->json('data.0.category'), 'the rename follows its services');

        $this->putJson("/api/v1/categories/{$uuid}", ['name' => 'Nail Art Studio', 'status' => 'draft'])->assertOk();
        $this->assertSame([], $this->websiteCategories(), 'drafting the category');
        $this->assertSame([], $this->website(), 'drafting the category takes its services off the menu');

        $this->putJson("/api/v1/categories/{$uuid}", ['name' => 'Nail Art Studio', 'status' => 'published'])->assertOk();
        $this->assertSame(['Chrome Powder'], $this->website(), 'publishing it again brings them back');
    }

    public function test_publishing_many_draft_categories_at_once_puts_them_and_their_services_on_the_website(): void
    {
        $this->actingAsSuperAdmin();
        $drafts = collect(['Mehndi', 'Massage', 'Facials'])->map(fn (string $name) => $this->category($name, ['status' => 'draft']));
        foreach ($drafts as $category) {
            Service::factory()->create(['name' => $category->name.' Session', 'category' => $category->name, 'category_id' => $category->id, 'status' => 'published']);
        }
        $this->assertSame([], $this->website());
        $this->assertSame([], $this->websiteCategories());

        $this->postJson('/api/v1/categories/bulk-status', ['uuids' => $drafts->pluck('uuid')->all(), 'status' => 'published'])
            ->assertOk()->assertJsonPath('data.updated', 3);

        $this->assertEqualsCanonicalizing(['Facials', 'Massage', 'Mehndi'], $this->websiteCategories());
        $this->assertCount(3, $this->website());
        $this->assertDatabaseHas('activity_logs', ['action' => 'category.bulk_status_updated']);

        $this->postJson('/api/v1/categories/bulk-status', ['uuids' => [$drafts[0]->uuid], 'status' => 'nonsense'])->assertStatus(422);
    }

    public function test_only_the_super_admin_can_bulk_change_category_status(): void
    {
        $category = $this->category('Mehndi', ['status' => 'draft']);
        $this->actingAsBranchAdmin();

        $this->postJson('/api/v1/categories/bulk-status', ['uuids' => [$category->uuid], 'status' => 'published'])->assertForbidden();
    }

    public function test_a_branch_admins_own_item_is_not_on_the_salon_wide_menu(): void
    {
        $this->actingAsSuperAdmin();
        $this->category('Manicure');
        $this->add('Salon Service');

        $branch = Branch::factory()->create();
        $this->actingAsBranchAdmin($branch);
        $this->postJson('/api/v1/services', ['name' => 'Branch Only', 'category' => 'Manicure', 'price' => 900, 'status' => 'published'])->assertCreated();

        $this->assertSame(['Salon Service'], $this->website());
        $this->assertSame(['Branch Only', 'Salon Service'], collect($this->getJson("/api/v1/public/services?branch={$branch->uuid}")->json('data'))->pluck('name')->sort()->values()->all());
    }
}
