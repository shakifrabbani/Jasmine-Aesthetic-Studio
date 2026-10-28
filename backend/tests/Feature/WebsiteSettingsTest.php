<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\AboutContent;
use App\Models\HomepageSection;
use App\Models\PageSeo;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Covers the 5 singleton/config-keyed CMS entities: About, Website, SEO, Homepage Sections, Page SEO. */
class WebsiteSettingsTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    public function test_guest_cannot_view_about_content(): void
    {
        $this->getJson('/api/v1/about-content')->assertStatus(401);
    }

    public function test_about_content_is_created_on_first_access_and_then_reused(): void
    {
        $this->actingAsAdmin();

        $first = $this->getJson('/api/v1/about-content')->assertStatus(200);
        $this->getJson('/api/v1/about-content')->assertStatus(200);

        $this->assertSame(1, AboutContent::query()->count());
        $this->assertNull($first->json('data.title'));
    }

    public function test_admin_can_update_about_content_and_manage_its_image_array(): void
    {
        Storage::fake('public');
        $this->actingAsAdmin();

        $created = $this->post('/api/v1/about-content', [
            '_method' => 'PUT',
            'title' => 'About Trending Nail Bar',
            'new_images' => [UploadedFile::fake()->image('one.jpg'), UploadedFile::fake()->image('two.jpg')],
        ])->assertStatus(200);

        $this->assertCount(2, $created->json('data.images'));
        $keepPath = $created->json('data.images.0.path');
        $removePath = $created->json('data.images.1.path');

        $updated = $this->post('/api/v1/about-content', [
            '_method' => 'PUT',
            'title' => 'About Trending Nail Bar',
            'remove_images' => [$removePath],
        ])->assertStatus(200);

        $this->assertCount(1, $updated->json('data.images'));
        $this->assertSame($keepPath, $updated->json('data.images.0.path'));
        Storage::disk('public')->assertMissing($removePath);
        Storage::disk('public')->assertExists($keepPath);
    }

    public function test_admin_can_update_website_settings_with_nested_json_fields(): void
    {
        $this->actingAsAdmin();

        $response = $this->post('/api/v1/website-settings', [
            '_method' => 'PUT',
            'salon_name' => 'Trending Nail Bar',
            'currency' => 'AED',
            'social_media' => json_encode(['facebook' => 'https://facebook.com/trendingnailbar']),
            'business_hours' => json_encode(['monday' => ['open' => '09:00', 'close' => '20:00', 'closed' => false]]),
        ])->assertStatus(200);

        $this->assertSame('https://facebook.com/trendingnailbar', $response->json('data.social_media.facebook'));
        $this->assertSame('09:00', $response->json('data.business_hours.monday.open'));
    }

    public function test_the_website_shows_service_and_deal_prices_unless_the_super_admin_turns_it_off(): void
    {
        // Every site keeps its prices until someone chooses otherwise.
        $this->getJson('/api/v1/public/settings')->assertOk()->assertJsonPath('data.show_service_prices', true);

        $this->actingAsAdmin();
        $this->post('/api/v1/website-settings', ['_method' => 'PUT', 'show_service_prices' => '0'])
            ->assertOk()->assertJsonPath('data.show_service_prices', false);

        // The public settings the website reads follow at once (cached copy refreshed).
        $this->getJson('/api/v1/public/settings')->assertOk()->assertJsonPath('data.show_service_prices', false);

        // Saving other settings leaves the choice alone.
        $this->post('/api/v1/website-settings', ['_method' => 'PUT', 'salon_name' => 'Trending Nail Bar'])
            ->assertOk()->assertJsonPath('data.show_service_prices', false);

        $this->post('/api/v1/website-settings', ['_method' => 'PUT', 'show_service_prices' => '1'])
            ->assertOk()->assertJsonPath('data.show_service_prices', true);
        $this->post('/api/v1/website-settings', ['_method' => 'PUT', 'show_service_prices' => 'maybe'])
            ->assertStatus(422)->assertJsonValidationErrors('show_service_prices');
    }

    public function test_a_branch_admin_cannot_change_what_the_website_shows(): void
    {
        $this->actingAsBranchAdmin();

        $this->post('/api/v1/website-settings', ['_method' => 'PUT', 'show_service_prices' => '0'])->assertStatus(403);
    }

    public function test_admin_can_update_seo_settings(): void
    {
        $this->actingAsAdmin();

        $this->putJson('/api/v1/seo-settings', [
            'site_title' => 'Trending Nail Bar',
            'meta_description' => 'Luxury salon in Dubai.',
        ])->assertStatus(200)->assertJsonPath('data.site_title', 'Trending Nail Bar');
    }

    public function test_homepage_sections_are_a_fixed_seeded_set_that_can_only_be_updated(): void
    {
        $this->actingAsAdmin();
        HomepageSection::query()->create(['section_key' => 'services', 'title' => 'Our Services', 'item_count' => 6, 'display_order' => 0]);

        $this->putJson('/api/v1/homepage-sections/services', [
            'title' => 'Featured Services',
            'item_count' => 8,
        ])->assertStatus(200)->assertJsonPath('data.title', 'Featured Services');

        $this->getJson('/api/v1/homepage-sections/does-not-exist')->assertStatus(404);
    }

    public function test_admin_can_update_page_seo_by_key(): void
    {
        $this->actingAsAdmin();
        PageSeo::query()->create(['page_key' => 'home', 'title' => 'Home']);

        $this->putJson('/api/v1/page-seo/home', [
            'title' => 'Trending Nail Bar — Home',
            'description' => 'Welcome to Trending Nail Bar.',
        ])->assertStatus(200)->assertJsonPath('data.title', 'Trending Nail Bar — Home');
    }
}
