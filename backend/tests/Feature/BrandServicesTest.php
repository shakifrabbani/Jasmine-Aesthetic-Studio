<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Branch;
use App\Models\Category;
use App\Models\Clinic\Category as ClinicCategory;
use App\Models\Clinic\Setting;
use App\Models\Clinic\Treatment;
use App\Models\Service;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * The studio's services and the clinic's treatments are two separate menus:
 * each has its own categories, prices (fixed, a range, a price per option or
 * on request) and website, and neither business's staff can reach the other's.
 */
class BrandServicesTest extends TestCase
{
    use RefreshDatabase;

    private function studioCategory(string $name): Category
    {
        return Category::query()->create(['name' => $name, 'slug' => Category::uniqueSlug($name), 'status' => 'published']);
    }

    private function clinicStaff(string $role = 'admin'): User
    {
        $user = User::factory()->create(['role' => UserRole::ClinicStaff->value, 'clinic_role' => $role, 'branch_id' => null]);
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    // ---- The studio's menu ----

    public function test_studio_services_take_every_kind_of_price(): void
    {
        $this->actingAsSuperAdmin();
        $this->studioCategory('Hair Treatments');
        $base = ['category' => 'Hair Treatments', 'status' => 'published'];

        // A range needs its top, above its bottom.
        $this->postJson('/api/v1/services', [...$base, 'name' => 'Glow', 'price_type' => 'range', 'price' => 6000])->assertStatus(422)->assertJsonValidationErrors('max_price');
        $this->postJson('/api/v1/services', [...$base, 'name' => 'Glow', 'price_type' => 'range', 'price' => 6000, 'max_price' => 5000])->assertStatus(422)->assertJsonValidationErrors('max_price');
        $range = $this->postJson('/api/v1/services', [...$base, 'name' => 'Glow', 'price_type' => 'range', 'price' => 6000, 'max_price' => 9000])->assertCreated()->json('data');
        $this->assertEquals([6000, 9000], [$range['price'], $range['max_price']]);

        // Options need at least one; the lowest becomes the price. A multipart form sends them as JSON.
        $this->postJson('/api/v1/services', [...$base, 'name' => 'Keratin', 'price_type' => 'options'])->assertStatus(422)->assertJsonValidationErrors('price_options');
        $keratin = $this->postJson('/api/v1/services', [...$base, 'name' => 'Keratin', 'price_type' => 'options', 'price_note' => 'By hair length',
            'price_options' => json_encode([['name' => 'Short Hair', 'price' => 13000], ['name' => 'Medium Hair', 'price' => 16000], ['name' => 'Long Hair', 'price' => 20000]]),
        ])->assertCreated()->json('data');
        $this->assertEquals(13000, $keratin['price']);
        $this->assertSame(['Short Hair', 'Medium Hair', 'Long Hair'], array_column($keratin['price_options'], 'name'));
        $this->assertSame('By hair length', $keratin['price_note']);

        // Changing the price later changes it on the website at once.
        $this->putJson("/api/v1/services/{$keratin['uuid']}", [...$base, 'name' => 'Keratin', 'price_type' => 'options',
            'price_options' => [['name' => 'Short Hair', 'price' => 14000], ['name' => 'Long Hair', 'price' => 21000]],
        ])->assertOk();
        $public = collect($this->getJson('/api/v1/public/services')->assertOk()->json('data'))->keyBy('name');
        $this->assertEquals(14000, $public['Keratin']['price']);
        $this->assertSame([14000, 21000], array_map('intval', array_column($public['Keratin']['price_options'], 'price')));
        $this->assertSame('range', $public['Glow']['price_type']);

        // A price on request has none; a flagged price says it still needs checking.
        $tattoo = $this->postJson('/api/v1/services', [...$base, 'name' => 'Consult', 'price_type' => 'on_request', 'price_note' => 'Varies by size', 'price_to_confirm' => true])->assertCreated()->json('data');
        $this->assertEquals(0, $tattoo['price']);
        $this->assertTrue($tattoo['price_to_confirm']);
    }

    public function test_the_studio_menu_follows_the_display_order_and_categories_keep_a_description(): void
    {
        $this->actingAsSuperAdmin();
        $category = $this->studioCategory('Waxing');
        $this->putJson("/api/v1/categories/{$category->uuid}", ['name' => 'Waxing', 'status' => 'published', 'description' => 'Smooth skin, gently.'])->assertOk();
        $this->assertSame('Smooth skin, gently.', $category->fresh()->description);

        foreach ([['Half Arm', 2], ['Full Body', 1], ['Full Leg', 3]] as [$name, $order]) {
            $this->postJson('/api/v1/services', ['name' => $name, 'category' => 'Waxing', 'price' => 500, 'status' => 'published', 'display_order' => $order])->assertCreated();
        }
        $this->assertSame(['Full Body', 'Half Arm', 'Full Leg'], collect($this->getJson('/api/v1/public/services')->json('data'))->pluck('name')->all());
    }

    // ---- The clinic's menu ----

    public function test_clinic_treatments_have_their_own_categories(): void
    {
        $this->clinicStaff();
        $laser = $this->postJson('/api/v1/clinic/categories', ['name' => 'Laser Treatments', 'status' => 'active', 'display_order' => 2])->assertCreated()->json('data.uuid');
        $treatment = $this->postJson('/api/v1/clinic/treatments', ['name' => 'Full Face', 'category_uuid' => $laser, 'price' => 3000, 'duration_minutes' => 30, 'status' => 'active'])
            ->assertCreated()->json('data');
        $this->assertSame('Laser Treatments', $treatment['category']);
        $this->assertSame('Laser Treatments', $treatment['menu_category']['name']);

        // A rename follows onto its treatments; a category in use cannot be deleted.
        $this->putJson("/api/v1/clinic/categories/{$laser}", ['name' => 'Laser', 'status' => 'active'])->assertOk();
        $this->assertSame('Laser', Treatment::query()->where('uuid', $treatment['uuid'])->value('category'));
        $this->deleteJson("/api/v1/clinic/categories/{$laser}")->assertStatus(422);
    }

    public function test_the_clinic_bills_ranges_options_and_prices_on_request_within_their_limits(): void
    {
        $this->clinicStaff();
        $make = fn (array $attributes) => Treatment::query()->create(['duration_minutes' => 30, 'status' => 'active', 'show_on_website' => true, 'price' => 0, ...$attributes]);
        $drip = $make(['name' => 'Skin Glowing Drips', 'price_type' => 'range', 'price' => 6000, 'max_price' => 9000]);
        $laser = $make(['name' => 'Laser', 'price_type' => 'options', 'price_options' => [['name' => 'Full Face', 'price' => 3000], ['name' => 'Full Body', 'price' => 25000]]]);
        $tattoo = $make(['name' => 'Tattoo Removal', 'price_type' => 'on_request', 'price_note' => 'Price varies by size']);
        $botox = $make(['name' => 'Botox', 'price' => 17000]);
        $this->assertEquals(3000, $laser->fresh()->price, 'the lowest option is the list price');

        $bill = fn (array $line) => $this->postJson('/api/v1/clinic/invoices', ['idempotency_key' => (string) Str::uuid(), 'items' => [['kind' => 'treatment', 'quantity' => 1, ...$line]]]);

        $bill(['uuid' => $drip->uuid, 'unit_price' => 9500])->assertStatus(422);
        $this->assertEquals(7500, $bill(['uuid' => $drip->uuid, 'unit_price' => 7500])->assertCreated()->json('data.total'));
        $bill(['uuid' => $laser->uuid])->assertStatus(422);
        $bill(['uuid' => $laser->uuid, 'option' => 'Half Face'])->assertStatus(422);
        $line = $bill(['uuid' => $laser->uuid, 'option' => 'full body'])->assertCreated()->json('data');
        $this->assertEquals(25000, $line['total']);
        $this->assertSame('Laser (full body)', $line['items'][0]['description']);
        $bill(['uuid' => $tattoo->uuid])->assertStatus(422);
        $this->assertEquals(12000, $bill(['uuid' => $tattoo->uuid, 'unit_price' => 12000])->assertCreated()->json('data.total'));
        // A fixed price is the price list's, whatever the browser sends.
        $this->assertEquals(17000, $bill(['uuid' => $botox->uuid, 'unit_price' => 1])->assertCreated()->json('data.total'));
    }

    public function test_the_clinic_website_lists_its_categories_and_full_pricing(): void
    {
        $category = ClinicCategory::query()->create(['name' => 'PRP & Mesotherapy', 'status' => 'active']);
        ClinicCategory::query()->create(['name' => 'Hidden', 'status' => 'inactive']);
        Treatment::query()->create(['name' => 'Exosomes', 'category_id' => $category->id, 'category' => $category->name, 'price_type' => 'range', 'price' => 25000, 'max_price' => 50000,
            'duration_minutes' => 30, 'status' => 'active', 'show_on_website' => true, 'is_featured' => true]);
        Setting::current()->update(['show_prices' => true]);

        $data = $this->getJson('/api/v1/public/clinic')->assertOk()->json('data');
        $this->assertSame(['PRP & Mesotherapy'], array_column($data['categories'], 'name'));
        $this->assertSame([$category->uuid, 'range', '25000.00', '50000.00', true], [
            $data['treatments'][0]['category_uuid'], $data['treatments'][0]['price_type'], $data['treatments'][0]['price'], $data['treatments'][0]['max_price'], $data['treatments'][0]['is_featured'],
        ]);

        Setting::current()->update(['show_prices' => false]);
        $hidden = $this->getJson('/api/v1/public/clinic')->json('data.treatments.0');
        $this->assertSame([null, null, 'range'], [$hidden['price'], $hidden['max_price'], $hidden['price_type']]);
    }

    // ---- The supplied price lists ----

    public function test_the_price_lists_load_into_their_own_menus_once_and_never_overwrite_edits(): void
    {
        $this->seed(\Database\Seeders\JasmineMenuSeeder::class);

        $keratin = Service::query()->where('name', 'Keratin')->firstOrFail();
        $this->assertSame(['options', 13000.0, ['Short Hair', 'Medium Hair', 'Long Hair']], [$keratin->price_type, (float) $keratin->price, array_column($keratin->price_options, 'name')]);
        $this->assertTrue(Category::findByName('Hair Treatments')->pos_price_editable, 'the till charges the price for the hair length');
        $this->assertTrue(Service::query()->where('name', 'Full Leg')->value('price_to_confirm'));
        $this->assertSame(2, Service::query()->where('name', 'like', 'Full Body%')->count(), 'waxing and massage both, with their own slugs');

        $drips = Treatment::query()->where('name', 'Skin Glowing Drips')->firstOrFail();
        $this->assertSame(['range', 6000.0, 9000.0, 'Skin & Aesthetic Treatments'], [$drips->price_type, (float) $drips->price, (float) $drips->max_price, $drips->category]);
        $this->assertSame('on_request', Treatment::query()->where('name', 'Tattoo Removal')->value('price_type'));
        $this->assertTrue(Treatment::query()->where('name', 'Simple Facial')->value('price_to_confirm'));
        $this->assertTrue((bool) Setting::current()->show_prices);

        // No studio item in the clinic's menu, no treatment in the studio's.
        $this->assertSame(0, Service::query()->where('name', 'like', '%Facial%')->orWhere('name', 'like', '%Laser%')->count());
        $this->assertSame(0, Treatment::query()->whereIn('name', ['Manicure', 'Keratin', 'Barat Makeup'])->count());

        // A price changed in the admin panel survives running it again, and nothing doubles.
        $keratin->update(['price_type' => 'options', 'price_options' => [['name' => 'Short Hair', 'price' => 15000]]]);
        $counts = [Service::query()->count(), Category::query()->count(), Treatment::query()->count(), ClinicCategory::query()->count()];
        $this->seed(\Database\Seeders\JasmineMenuSeeder::class);
        $this->assertSame($counts, [Service::query()->count(), Category::query()->count(), Treatment::query()->count(), ClinicCategory::query()->count()]);
        $this->assertEquals(15000, $keratin->fresh()->price);
        $this->assertSame([36, 7, 24, 5], $counts);
    }

    // ---- Neither business reaches the other's menu ----

    public function test_clinic_staff_cannot_reach_the_studio_menu(): void
    {
        $this->studioCategory('Waxing');
        $service = Service::factory()->create(['category' => 'Waxing']);
        $this->clinicStaff();

        $this->getJson('/api/v1/services')->assertStatus(403);
        $this->postJson('/api/v1/services', ['name' => 'X', 'category' => 'Waxing', 'price' => 1, 'status' => 'published'])->assertStatus(403);
        $this->putJson("/api/v1/services/{$service->uuid}", ['name' => 'X', 'category' => 'Waxing', 'price' => 1, 'status' => 'published'])->assertStatus(403);
        $this->deleteJson("/api/v1/services/{$service->uuid}")->assertStatus(403);
        $this->getJson('/api/v1/categories')->assertStatus(403);
        $this->assertSame(1, Service::query()->count());
    }

    public function test_studio_admins_cannot_reach_the_clinic_menu(): void
    {
        $category = ClinicCategory::query()->create(['name' => 'Facials', 'status' => 'active']);
        $treatment = Treatment::query()->create(['name' => 'Gold Facial', 'category_id' => $category->id, 'price' => 4000, 'duration_minutes' => 30, 'status' => 'active']);
        $branch = Branch::factory()->create();
        Sanctum::actingAs(User::factory()->create(['role' => UserRole::BranchAdmin->value, 'branch_id' => $branch->id]), ['*']);

        foreach (['treatments', 'categories'] as $resource) {
            $this->getJson("/api/v1/clinic/{$resource}")->assertStatus(403);
            $this->postJson("/api/v1/clinic/{$resource}", ['name' => 'X', 'status' => 'active', 'price' => 1, 'duration_minutes' => 30])->assertStatus(403);
        }
        $this->putJson("/api/v1/clinic/treatments/{$treatment->uuid}", ['name' => 'X', 'price' => 1, 'duration_minutes' => 30, 'status' => 'active'])->assertStatus(403);
        $this->deleteJson("/api/v1/clinic/categories/{$category->uuid}")->assertStatus(403);
        $this->assertSame('Gold Facial', $treatment->fresh()->name);
    }

    public function test_clinic_staff_without_the_treatments_role_cannot_change_prices(): void
    {
        $treatment = Treatment::query()->create(['name' => 'Gold Facial', 'price' => 4000, 'duration_minutes' => 30, 'status' => 'active']);
        $this->clinicStaff('receptionist');

        $this->getJson('/api/v1/clinic/treatments')->assertOk();
        $this->putJson("/api/v1/clinic/treatments/{$treatment->uuid}", ['name' => 'Gold Facial', 'price' => 1, 'duration_minutes' => 30, 'status' => 'active'])->assertStatus(403);
        $this->postJson('/api/v1/clinic/categories', ['name' => 'X', 'status' => 'active'])->assertStatus(403);
        $this->assertEquals(4000, $treatment->fresh()->price);
    }
}
