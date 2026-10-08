<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\Coupon;
use App\Models\Offer;
use App\Models\PricingPlan;
use App\Models\Review;
use App\Models\Testimonial;
use Illuminate\Database\Seeder;

/**
 * Demo data for the Content & Marketing module (pricing plans, offers,
 * coupons, testimonials, reviews). Truncates first, same as DemoDataSeeder,
 * so it's safe to re-run without stacking duplicates.
 */
class ContentMarketingSeeder extends Seeder
{
    public function run(): void
    {
        Review::query()->forceDelete();
        Testimonial::query()->forceDelete();
        Coupon::query()->forceDelete();
        Offer::query()->forceDelete();
        PricingPlan::query()->forceDelete();

        // The real membership plans (the truncate above cleared them), plus a
        // couple of drafts so the admin list shows the draft state.
        $this->call(MembershipPlansSeeder::class);
        PricingPlan::factory()->draft()->count(2)->create();

        Offer::factory()->count(3)->create(['is_featured' => true]);
        Offer::factory()->upcoming()->count(2)->create();
        Offer::factory()->expired()->count(2)->create();
        Offer::factory()->inactive()->count(1)->create();

        Coupon::factory()->count(5)->create();
        Coupon::factory()->expired()->count(2)->create();
        Coupon::factory()->inactive()->count(1)->create();

        Testimonial::factory()->published()->count(6)->sequence(
            fn ($sequence) => ['display_order' => $sequence->index],
        )->create();
        Testimonial::factory()->approved()->count(2)->create(); // approved, not yet published
        Testimonial::factory()->count(3)->create(); // pending

        Review::factory()->approved()->count(8)->create();
        Review::factory()->withReply()->count(4)->create();
        Review::factory()->count(5)->create(); // pending
    }
}
