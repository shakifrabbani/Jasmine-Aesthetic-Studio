<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Service;
use App\Models\Staff;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Catalogue → Categories is the one list every menu follows: the till's
 * category tiles, the website's menu and the admin forms. A service is
 * linked to one of them, carries its name, and follows its renames; a
 * draft category takes its services off the menus.
 */
class MenuCategoriesTest extends TestCase
{
    use RefreshDatabase;

    private function category(string $name, array $attributes = []): Category
    {
        return Category::query()->create(array_merge(['name' => $name, 'slug' => Category::uniqueSlug($name), 'status' => 'published'], $attributes));
    }

    private function servicePayload(array $overrides = []): array
    {
        return array_merge(['name' => 'Gel Overlay', 'category' => 'Gel Color & Designs', 'price' => 3000, 'status' => 'published'], $overrides);
    }

    /** @return string[] the category of every service on the public menu, by service name */
    private function publicMenu(): array
    {
        return collect($this->getJson('/api/v1/public/services')->assertOk()->json('data'))->pluck('category', 'name')->all();
    }

    public function test_a_service_can_only_be_added_under_an_existing_category(): void
    {
        $this->actingAsSuperAdmin();
        $category = $this->category('Gel Color & Designs');

        $this->postJson('/api/v1/services', $this->servicePayload(['category' => 'Manicures']))
            ->assertStatus(422)->assertJsonValidationErrors('category');

        $uuid = $this->postJson('/api/v1/services', $this->servicePayload(['category' => 'gel color & designs']))->assertCreated()->json('data.uuid');

        $service = Service::query()->where('uuid', $uuid)->firstOrFail();
        $this->assertSame($category->id, $service->category_id);
        $this->assertSame('Gel Color & Designs', $service->category, 'stored under the category\'s own spelling');
    }

    public function test_deals_keep_their_own_heading_without_a_category(): void
    {
        $this->actingAsSuperAdmin();

        $uuid = $this->postJson('/api/v1/services', $this->servicePayload(['name' => 'Bridal Package', 'category' => Service::DEALS_CATEGORY]))->assertCreated()->json('data.uuid');

        $this->assertNull(Service::query()->where('uuid', $uuid)->value('category_id'));
        $this->assertSame(Service::DEALS_CATEGORY, $this->publicMenu()['Bridal Package']);
    }

    public function test_renaming_a_category_renames_it_on_its_services_and_specialists(): void
    {
        $this->actingAsSuperAdmin();
        $category = $this->category('Gel Polish');
        $service = Service::factory()->create(['name' => 'Gel Overlay', 'category' => 'Gel Polish']);
        $staff = Staff::factory()->create(['specialization' => 'Gel Polish']);
        $this->assertSame(['Gel Overlay' => 'Gel Polish'], $this->publicMenu());

        $this->putJson("/api/v1/categories/{$category->uuid}", ['name' => 'Gel Color & Designs', 'status' => 'published'])->assertOk();

        $this->assertSame('Gel Color & Designs', $service->fresh()->category);
        $this->assertSame('Gel Color & Designs', $staff->fresh()->specialization);
        $this->assertSame(['Gel Overlay' => 'Gel Color & Designs'], $this->publicMenu(), 'the cached menu follows straight away');
    }

    public function test_a_category_that_is_not_published_takes_its_services_off_the_menus(): void
    {
        $this->actingAsSuperAdmin();
        $massage = $this->category('Massage');
        Service::factory()->create(['name' => 'Head Massage', 'category' => 'Massage']);
        Service::factory()->create(['name' => 'Gel Overlay', 'category' => 'Gel Color & Designs']);

        $this->putJson("/api/v1/categories/{$massage->uuid}", ['name' => 'Massage', 'status' => 'draft'])->assertOk();

        $this->assertSame(['Gel Overlay' => 'Gel Color & Designs'], $this->publicMenu());
        $this->assertSame(['Gel Color & Designs'], collect($this->getJson('/api/v1/public/categories')->json('data'))->pluck('name')->all());
    }

    public function test_a_category_with_services_in_it_cannot_be_deleted(): void
    {
        $this->actingAsSuperAdmin();
        $massage = $this->category('Massage');
        $empty = $this->category('Tattoos');
        $service = Service::factory()->create(['category' => 'Massage']);

        $this->deleteJson("/api/v1/categories/{$massage->uuid}")->assertStatus(422)->assertJsonValidationErrors('category');
        $this->postJson('/api/v1/categories/bulk-delete', ['uuids' => [$massage->uuid, $empty->uuid]])->assertStatus(422);
        $this->assertNotSoftDeleted($empty);

        $service->delete();
        $this->deleteJson("/api/v1/categories/{$massage->uuid}")->assertOk();
    }

    public function test_categories_come_in_the_menu_order_set_in_the_admin(): void
    {
        $this->actingAsSuperAdmin();
        $this->category('Massage', ['display_order' => 2]);
        $this->category('Nail Extensions', ['display_order' => 1]);
        $added = $this->postJson('/api/v1/categories', ['name' => 'Facials', 'status' => 'published'])->assertCreated()->json('data');

        $this->assertSame(3, $added['display_order'], 'a new category goes to the end');
        $this->assertSame(['Nail Extensions', 'Massage', 'Facials'], collect($this->getJson('/api/v1/public/categories')->json('data'))->pluck('name')->all());
        $this->assertSame(['Nail Extensions', 'Massage', 'Facials'], collect($this->getJson('/api/v1/categories')->json('data'))->pluck('name')->all());
    }

    public function test_category_names_are_unique_and_deals_is_reserved(): void
    {
        $this->actingAsSuperAdmin();
        $this->category('Massage');

        $this->postJson('/api/v1/categories', ['name' => 'Massage', 'status' => 'published'])->assertStatus(422)->assertJsonValidationErrors('name');
        $this->postJson('/api/v1/categories', ['name' => Service::DEALS_CATEGORY, 'status' => 'published'])->assertStatus(422)->assertJsonValidationErrors('name');
    }

    public function test_the_admin_list_shows_how_many_services_each_category_holds(): void
    {
        $this->actingAsSuperAdmin();
        $this->category('Massage');
        Service::factory()->count(2)->create(['category' => 'Massage']);

        $this->assertSame(2, $this->getJson('/api/v1/categories')->assertOk()->json('data.0.services_count'));
    }

    public function test_a_service_saved_outside_the_api_still_lands_in_a_category(): void
    {
        // Seeders and imports write services directly; the link is kept anyway.
        $service = Service::factory()->create(['category' => 'Microblading']);

        $category = Category::query()->where('name', 'Microblading')->firstOrFail();
        $this->assertSame($category->id, $service->category_id);
        $this->assertSame('published', $category->status->value);
    }
}
