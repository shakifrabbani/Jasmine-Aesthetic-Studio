<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\FeatureGroup;
use App\Enums\FooterLinkGroup;
use App\Models\AboutContent;
use App\Models\FeatureItem;
use App\Models\FooterLink;
use App\Models\Gallery;
use App\Models\HeroSlide;
use App\Models\HomepageSection;
use App\Models\PageSeo;
use App\Models\SeoSetting;
use App\Models\Staff;
use App\Models\Testimonial;
use App\Models\WebsiteSetting;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;

/**
 * Demo data for the Website CMS module. Truncates its own new tables first,
 * same convention as ContentMarketingSeeder/WebsiteContentSeeder — safe to
 * re-run. Also lightly touches existing Staff/Testimonial rows (flags a few
 * as featured) and adds a handful of Gallery rows, since this module is the
 * first thing that actually reads "featured" for public display and no
 * earlier seeder populated it meaningfully (Gallery had no demo rows at
 * all — Module 9 built its CRUD but never seeded it).
 */
class WebsiteCmsSeeder extends Seeder
{
    public function run(): void
    {
        HeroSlide::query()->forceDelete();
        FeatureItem::query()->forceDelete();
        FooterLink::query()->forceDelete();
        AboutContent::query()->delete();
        HomepageSection::query()->delete();
        WebsiteSetting::query()->delete();
        SeoSetting::query()->delete();
        PageSeo::query()->delete();

        HeroSlide::factory()->count(3)->sequence(
            [
                'badge_text' => "We're Turning 1",
                'heading' => 'Celebrate With Us —',
                'highlighted_heading' => 'Flat 50% Off',
                'description' => 'Our anniversary gift to you: a flat 50% off on all services for one day only. Book early — slots fill fast!',
                'display_order' => 0,
            ],
            [
                'badge_text' => 'Trending Nail Bar',
                'heading' => 'Nails That Are Always',
                'highlighted_heading' => 'Trending',
                'description' => 'Gel, acrylic, polygel and hand-painted nail art by certified nail artists — at every branch.',
                'display_order' => 1,
            ],
            [
                'badge_text' => 'Book Today',
                'heading' => 'Pamper Your Hands &',
                'highlighted_heading' => 'Feet',
                'description' => 'Spa manicures, jelly pedicures and paraffin treatments in a calm, hygienic studio.',
                'display_order' => 2,
            ],
        )->create();

        FeatureItem::factory()->count(4)->sequence(
            ['icon' => 'award', 'title' => 'Certified Nail Artists', 'description' => 'Trained technicians who keep up with every new technique and trend.', 'display_order' => 0],
            ['icon' => 'sparkles', 'title' => 'Premium Gel & Acrylics', 'description' => 'Salon-grade, long-wear brands that are kind to your natural nails.', 'display_order' => 1],
            ['icon' => 'heart', 'title' => 'Designs Made For You', 'description' => 'From a clean nude to full custom art — tell us the vibe, we create it.', 'display_order' => 2],
            ['icon' => 'shield-check', 'title' => 'Sterilised Tools, Always', 'description' => 'Hospital-grade sterilisation and fresh files for every single client.', 'display_order' => 3],
        )->create(['group' => FeatureGroup::WhyChooseUs->value]);

        FeatureItem::factory()->count(3)->sequence(
            ['icon' => 'users', 'title' => 'Skilled Nail Artists', 'description' => 'A passionate team of nail technicians and artists at every branch.', 'display_order' => 0],
            ['icon' => 'star', 'title' => 'Loved By Our Clients', 'description' => 'Thousands of happy hands and feet in our very first year.', 'display_order' => 1],
            ['icon' => 'gem', 'title' => 'Trend-Setting Designs', 'description' => 'Chrome, cat-eye, ombré, 3D art — if it is trending, we do it.', 'display_order' => 2],
        )->create(['group' => FeatureGroup::About->value]);

        AboutContent::create([
            'title' => "About Trending Nail Bar by Layb's",
            'subtitle' => 'One Year of Beautiful Nails',
            'description' => "Trending Nail Bar by Layb's is a dedicated nail studio for manicures, pedicures, gel, extensions and custom nail art. We started with one simple idea — salon-perfect nails in a clean, friendly space — and in our first year we've grown into multiple branches and thousands of happy clients.",
            'images' => [],
            'years_experience' => 1,
            'happy_clients' => 3000,
            'expert_staff' => 12,
            'services_count' => 40,
        ]);

        foreach ([
            ['section_key' => 'services', 'title' => 'Our Nail Services', 'description' => 'Manicures, pedicures, gel, extensions and nail art — all under one roof.', 'button_text' => 'View Full Menu', 'item_count' => 6, 'display_order' => 0],
            ['section_key' => 'team', 'title' => 'Meet Our Nail Artists', 'description' => 'The talented hands behind every trending set.', 'button_text' => 'Meet The Team', 'item_count' => 4, 'display_order' => 1],
            ['section_key' => 'gallery', 'title' => 'Nail Gallery', 'description' => 'Fresh sets straight from our studios.', 'button_text' => 'View Gallery', 'item_count' => 8, 'display_order' => 2],
            ['section_key' => 'testimonials', 'title' => 'What Our Clients Say', 'description' => 'Real stories from our happy clients.', 'button_text' => null, 'item_count' => 6, 'display_order' => 3],
            ['section_key' => 'pricing', 'title' => 'Membership Plans', 'description' => 'Pick the plan that matches your nail routine.', 'button_text' => 'View All Plans', 'item_count' => 3, 'display_order' => 4],
        ] as $section) {
            HomepageSection::create($section);
        }

        FooterLink::factory()->count(4)->sequence(
            ['label' => 'About Us', 'url' => '/about', 'display_order' => 0],
            ['label' => 'Book Appointment', 'url' => '/book', 'display_order' => 1],
            ['label' => 'Privacy Policy', 'url' => '/privacy', 'display_order' => 2],
            ['label' => 'Terms & Conditions', 'url' => '/terms', 'display_order' => 3],
        )->create(['group' => FooterLinkGroup::QuickLinks->value]);

        FooterLink::factory()->count(3)->sequence(
            ['label' => 'Manicures & Pedicures', 'url' => '/services', 'display_order' => 0],
            ['label' => 'Gel & Extensions', 'url' => '/services', 'display_order' => 1],
            ['label' => 'Nail Art', 'url' => '/services', 'display_order' => 2],
        )->create(['group' => FooterLinkGroup::ServicesLinks->value]);

        WebsiteSetting::create([
            'salon_name' => "Trending Nail Bar by Layb's",
            'currency' => 'PKR',
            'timezone' => 'Asia/Karachi',
            'language' => 'en',
            // Salon-wide contact shown on the site (the flagship at Mall One,
            // Lahore); each branch's own phone and address live on its Branch
            // record (admin -> Branches).
            'phone' => null,
            'email' => 'trendingnailbarbylaybs@gmail.com',
            'address' => 'Shop No. 5-A, First Floor, Mall One, 94-D1, Gulberg III, Lahore',
            // Default opening hours for every branch that doesn't set its own —
            // the salon's: every day, 11 AM to 11 PM.
            'business_hours' => [
                'monday' => ['open' => '11:00', 'close' => '23:00', 'closed' => false],
                'tuesday' => ['open' => '11:00', 'close' => '23:00', 'closed' => false],
                'wednesday' => ['open' => '11:00', 'close' => '23:00', 'closed' => false],
                'thursday' => ['open' => '11:00', 'close' => '23:00', 'closed' => false],
                'friday' => ['open' => '11:00', 'close' => '23:00', 'closed' => false],
                'saturday' => ['open' => '11:00', 'close' => '23:00', 'closed' => false],
                'sunday' => ['open' => '11:00', 'close' => '23:00', 'closed' => false],
            ],
            'social_media' => [
                'facebook' => 'https://www.facebook.com/people/Trending-Nail-Bar/61578178162861/',
                'instagram' => 'https://www.instagram.com/trendingnailbarbylaybs/',
                'twitter' => null,
                'tiktok' => 'https://www.tiktok.com/@trendingnailbarbylaybs',
            ],
            'google_maps_embed' => null,
            'booking_settings' => [
                'advance_booking_days' => 30,
                'min_notice_hours' => 2,
                'allow_online_booking' => true,
            ],
            'maintenance_mode' => false,
        ]);

        SeoSetting::create([
            'site_title' => "Trending Nail Bar by Layb's — Manicures, Pedicures, Gel & Nail Art",
            'meta_description' => "Trending Nail Bar by Layb's: manicures, pedicures, gel polish, acrylic & polygel extensions and custom nail art. Book online at your nearest branch.",
            'keywords' => 'nail bar, nail salon, manicure, pedicure, gel nails, acrylic nails, polygel, nail art, nail extensions, Pakistan',
            'robots_txt' => "User-agent: *\nAllow: /",
        ]);

        foreach (['home', 'about', 'services', 'gallery', 'pricing', 'contact', 'book'] as $page) {
            PageSeo::create([
                'page_key' => $page,
                'title' => "Trending Nail Bar by Layb's — ".ucfirst($page),
            ]);
        }

        Testimonial::query()->inRandomOrder()->limit(4)->get()->each(
            fn (Testimonial $testimonial, int $index) => $testimonial->update(['is_featured' => true, 'display_order' => $index]),
        );

        Staff::query()->inRandomOrder()->limit(4)->get()->each(
            fn (Staff $staff, int $index) => $staff->update(['is_featured' => true, 'display_order' => $index]),
        );

        $this->seedGallery();
    }

    /**
     * Starter gallery: the brand's nail illustrations (bundled in
     * seeders/data/gallery) copied onto the public disk, so the section works
     * on a fresh install. The admin swaps in real photos via Gallery uploads.
     */
    private function seedGallery(): void
    {
        Gallery::query()->forceDelete();

        $items = [
            ['Hand-Painted Nail Art', 'Nail Art'],
            ['Pink Ombré Extensions', 'Extensions'],
            ['Glitter Gel Set', 'Gel'],
            ['French Tips & Pink', 'Studio'],
            ['Nude & Pink Manicure', 'Nail Art'],
            ['Red Pedicure', 'Gel'],
            ['Pearl Chrome Set', 'Extensions'],
            ['Natural Nail Care', 'Studio'],
        ];

        foreach ($items as $index => [$title, $category]) {
            $number = $index + 1;
            $path = "gallery/nail-{$number}.webp";
            Storage::disk('public')->put($path, (string) file_get_contents(__DIR__."/data/gallery/nail-{$number}.webp"));

            Gallery::create([
                'title' => $title,
                'alt_text' => "{$title} at Trending Nail Bar by Layb's",
                'image_path' => $path,
                'category' => $category,
                'is_featured' => $number % 2 === 0,
                'display_order' => $index,
                'status' => 'published',
            ]);
        }
    }
}
