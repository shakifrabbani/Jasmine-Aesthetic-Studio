<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Faq;
use App\Models\FeatureItem;
use App\Models\FooterLink;
use App\Models\Gallery;
use App\Models\HeroSlide;
use App\Models\HomepageSection;
use App\Models\Offer;
use App\Models\Service;
use App\Models\Staff;
use App\Models\Testimonial;
use App\Models\WebsiteSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * The public marketing site's entire read surface — every action must work
 * with no Authorization header, and (more importantly) must only ever leak
 * published/active/featured rows and public-safe fields. Admin CRUD
 * correctness for the underlying entities is covered by their own test
 * files; this one is about the public/private boundary itself.
 */
class PublicApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_every_public_endpoint_is_reachable_without_authentication(): void
    {
        $endpoints = [
            '/api/v1/public/home',
            '/api/v1/public/about',
            '/api/v1/public/services',
            '/api/v1/public/categories',
            '/api/v1/public/staff',
            '/api/v1/public/gallery',
            '/api/v1/public/testimonials',
            '/api/v1/public/pricing',
            '/api/v1/public/offers',
            '/api/v1/public/faqs',
            '/api/v1/public/settings',
            '/api/v1/public/seo',
            '/api/v1/public/footer',
        ];

        foreach ($endpoints as $endpoint) {
            $this->getJson($endpoint)->assertStatus(200);
        }
    }

    public function test_admin_cms_routes_still_require_authentication(): void
    {
        $this->getJson('/api/v1/hero-slides')->assertStatus(401);
        $this->getJson('/api/v1/website-settings')->assertStatus(401);
        $this->getJson('/api/v1/homepage-sections')->assertStatus(401);
    }

    public function test_public_home_only_includes_active_hero_slides_in_order(): void
    {
        HeroSlide::factory()->create(['heading' => 'Inactive Slide', 'status' => 'inactive', 'display_order' => 0]);
        HeroSlide::factory()->create(['heading' => 'Second', 'status' => 'active', 'display_order' => 1]);
        HeroSlide::factory()->create(['heading' => 'First', 'status' => 'active', 'display_order' => 0]);

        $response = $this->getJson('/api/v1/public/home')->assertStatus(200);

        $this->assertCount(2, $response->json('data.hero_slides'));
        $this->assertSame('First', $response->json('data.hero_slides.0.heading'));
        $this->assertSame('Second', $response->json('data.hero_slides.1.heading'));
    }

    public function test_public_services_only_shows_published_services(): void
    {
        Service::factory()->create(['name' => 'Published Cut', 'status' => 'published']);
        Service::factory()->create(['name' => 'Draft Cut', 'status' => 'draft']);
        Service::factory()->create(['name' => 'Archived Cut', 'status' => 'archived']);

        $response = $this->getJson('/api/v1/public/services')->assertStatus(200);

        $names = collect($response->json('data'))->pluck('name');
        $this->assertTrue($names->contains('Published Cut'));
        $this->assertFalse($names->contains('Draft Cut'));
        $this->assertFalse($names->contains('Archived Cut'));
    }

    public function test_public_services_can_be_filtered_to_featured_only(): void
    {
        Service::factory()->create(['name' => 'Featured', 'is_featured' => true]);
        Service::factory()->create(['name' => 'Not Featured', 'is_featured' => false]);

        $response = $this->getJson('/api/v1/public/services?featured=1')->assertStatus(200);

        $names = collect($response->json('data'))->pluck('name');
        $this->assertSame(['Featured'], $names->all());
    }

    /** HR-internal fields must never reach the public "meet the team" page. */
    public function test_public_staff_excludes_hr_internal_fields(): void
    {
        Staff::factory()->create(['name' => 'Jane Stylist', 'email' => 'jane@internal.test', 'salary' => 6000, 'is_featured' => true]);

        $response = $this->getJson('/api/v1/public/staff')->assertStatus(200);
        $json = $response->json('data.0');

        $this->assertSame('Jane Stylist', $json['name']);
        $this->assertArrayNotHasKey('email', $json);
        $this->assertArrayNotHasKey('phone', $json);
        $this->assertArrayNotHasKey('salary', $json);
        $this->assertArrayNotHasKey('hired_at', $json);
    }

    public function test_public_staff_excludes_inactive_staff_but_keeps_on_leave(): void
    {
        Staff::factory()->create(['name' => 'Active One', 'status' => 'active']);
        Staff::factory()->create(['name' => 'On Leave One', 'status' => 'on_leave']);
        Staff::factory()->create(['name' => 'Inactive One', 'status' => 'inactive']);

        $names = collect($this->getJson('/api/v1/public/staff')->json('data'))->pluck('name');

        $this->assertTrue($names->contains('Active One'));
        $this->assertTrue($names->contains('On Leave One'));
        $this->assertFalse($names->contains('Inactive One'));
    }

    /** A customer's contact details must never leak through a public testimonial. */
    public function test_public_testimonials_exclude_customer_contact_details(): void
    {
        $customer = Customer::factory()->create(['name' => 'Happy Client', 'phone' => '+971500000000', 'email' => 'client@private.test']);
        Testimonial::factory()->published()->create(['customer_id' => $customer->id, 'is_featured' => true]);
        Testimonial::factory()->create(['customer_id' => $customer->id]); // pending — must not appear

        $response = $this->getJson('/api/v1/public/testimonials')->assertStatus(200);

        $this->assertCount(1, $response->json('data'));
        $this->assertSame('Happy Client', $response->json('data.0.customer_name'));
        $body = $response->getContent();
        $this->assertStringNotContainsString('+971500000000', $body);
        $this->assertStringNotContainsString('client@private.test', $body);
    }

    public function test_public_offers_only_shows_currently_running_offers(): void
    {
        $now = Carbon::now();
        Offer::factory()->create(['name' => 'Current', 'status' => 'active', 'starts_at' => $now->copy()->subDay(), 'ends_at' => $now->copy()->addDay()]);
        Offer::factory()->create(['name' => 'Upcoming', 'status' => 'active', 'starts_at' => $now->copy()->addWeek(), 'ends_at' => $now->copy()->addWeeks(2)]);
        Offer::factory()->create(['name' => 'Expired', 'status' => 'active', 'starts_at' => $now->copy()->subWeeks(2), 'ends_at' => $now->copy()->subWeek()]);
        Offer::factory()->create(['name' => 'Manually Off', 'status' => 'inactive', 'starts_at' => $now->copy()->subDay(), 'ends_at' => $now->copy()->addDay()]);

        $names = collect($this->getJson('/api/v1/public/offers')->json('data'))->pluck('name');

        $this->assertSame(['Current'], $names->all());
    }

    public function test_public_faqs_can_be_filtered_by_category(): void
    {
        Faq::factory()->create(['question' => 'Booking question?', 'category' => 'Booking']);
        Faq::factory()->create(['question' => 'General question?', 'category' => 'General']);

        $response = $this->getJson('/api/v1/public/faqs?category=Booking')->assertStatus(200);

        $this->assertCount(1, $response->json('data'));
        $this->assertSame('Booking question?', $response->json('data.0.question'));
    }

    public function test_public_gallery_only_shows_published_and_can_filter_by_category(): void
    {
        Gallery::create(['title' => 'Published Hair', 'image_path' => 'gallery/a.jpg', 'category' => 'Hair', 'status' => 'published']);
        Gallery::create(['title' => 'Draft Hair', 'image_path' => 'gallery/b.jpg', 'category' => 'Hair', 'status' => 'draft']);
        Gallery::create(['title' => 'Published Spa', 'image_path' => 'gallery/c.jpg', 'category' => 'Spa', 'status' => 'published']);

        $response = $this->getJson('/api/v1/public/gallery?category=Hair')->assertStatus(200);
        $titles = collect($response->json('data'))->pluck('title');

        $this->assertSame(['Published Hair'], $titles->all());
    }

    public function test_public_home_respects_each_sections_item_count_and_featured_flag(): void
    {
        HomepageSection::query()->create(['section_key' => 'services', 'title' => 'Our Services', 'item_count' => 2, 'display_order' => 0]);
        Service::factory()->count(3)->create(['is_featured' => true]);
        Service::factory()->create(['is_featured' => false]);

        $response = $this->getJson('/api/v1/public/home')->assertStatus(200);

        $this->assertSame('Our Services', $response->json('data.services.title'));
        $this->assertCount(2, $response->json('data.services.items'));
    }

    public function test_public_about_returns_singleton_content_and_its_feature_group_only(): void
    {
        FeatureItem::factory()->create(['group' => 'about', 'title' => 'About Feature', 'status' => 'active']);
        FeatureItem::factory()->create(['group' => 'why_choose_us', 'title' => 'Why Feature', 'status' => 'active']);

        $response = $this->getJson('/api/v1/public/about')->assertStatus(200);
        $titles = collect($response->json('data.features'))->pluck('title');

        $this->assertSame(['About Feature'], $titles->all());
    }

    public function test_public_footer_groups_links_and_includes_social_media_from_settings(): void
    {
        WebsiteSetting::query()->create(['salon_name' => 'Trending Nail Bar', 'social_media' => ['facebook' => 'https://facebook.com/trendingnailbar']]);
        FooterLink::factory()->create(['group' => 'quick_links', 'label' => 'About', 'display_order' => 0]);
        FooterLink::factory()->create(['group' => 'services_links', 'label' => 'Hair', 'display_order' => 0]);

        $response = $this->getJson('/api/v1/public/footer')->assertStatus(200);

        $this->assertSame('About', $response->json('data.quick_links.0.label'));
        $this->assertSame('Hair', $response->json('data.services_links.0.label'));
        $this->assertSame('https://facebook.com/trendingnailbar', $response->json('data.social_media.facebook'));
        $this->assertSame('Trending Nail Bar', $response->json('data.salon_name'));
    }
}
