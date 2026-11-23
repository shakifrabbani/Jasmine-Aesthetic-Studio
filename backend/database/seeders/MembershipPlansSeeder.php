<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\BillingPeriod;
use App\Enums\PricingPlanStatus;
use App\Models\PricingPlan;
use Illuminate\Database\Seeder;

/**
 * The website's three monthly nail memberships ("Membership Plans" on the
 * homepage). Benefits are priced against the live menu so each plan is
 * worth more than paying per visit:
 *
 *   Glow Essentials  Rs 3,000  — Classic Mani + Classic Pedi (Rs 4,000) + cuticle treatment
 *   Trendsetter      Rs 6,500  — Gel Mani + Spa Pedi (Rs 6,700) + nail-art upgrade + gel removal
 *   Luxe VIP         Rs 12,000 — BIAB/refill + Gel Pedi + hand-painted art (Rs 11,700) + add-ons
 *
 * Content, not demo data: safe on a live site and part of every install.
 * Create-only — a plan that already exists (matched by slug, even if it was
 * deleted in the admin panel) is left exactly as the owner edited it. Prices
 * and benefits are the owner's to change in admin → Pricing Plans.
 */
class MembershipPlansSeeder extends Seeder
{
    public const array PLANS = [
        [
            'slug' => 'glow-essentials',
            'name' => 'Glow Essentials',
            'short_description' => 'Neat, healthy nails every month.',
            'price' => 3000,
            'features' => [
                'Classic Manicure + Classic Pedicure every month (worth Rs 4,000)',
                'Free cuticle treatment once a month',
                '10% off all other services and add-ons',
                'Book online at any branch',
            ],
        ],
        [
            'slug' => 'trendsetter',
            'name' => 'Trendsetter',
            'short_description' => 'Long-lasting gel colour with a monthly art upgrade.',
            'price' => 6500,
            'is_popular' => true,
            'badge_text' => 'Most Popular',
            'features' => [
                'Gel Manicure + Spa Pedicure every month (worth Rs 6,700)',
                'One nail-art upgrade a month — chrome, cat-eye or French tips',
                'Free gel removal before every new gel set',
                '15% off all other services and add-ons',
                'Priority booking on weekends',
            ],
        ],
        [
            'slug' => 'luxe-vip',
            'name' => 'Luxe VIP',
            'short_description' => 'Full-set glamour with the works.',
            'price' => 12000,
            'features' => [
                'Builder Gel (BIAB) or Extension Refill every month (worth up to Rs 4,500)',
                'Gel Pedicure every month (worth Rs 4,200)',
                'Hand-painted nail art on your monthly set (worth Rs 3,000)',
                'Paraffin or 15-minute massage add-on at every visit',
                '20% off all other services, including the Bridal Nail Package',
                'Birthday treat and priority booking at every branch',
            ],
        ],
    ];

    private const string TERMS = 'Billed monthly from the day you join. Monthly services are for the member '
        .'only and don\'t roll over to the next month. Valid at every Jasmine Aesthetic Studio branch. Ask at the '
        .'counter or message us to join.';

    public function run(): void
    {
        foreach (self::PLANS as $order => $plan) {
            if (PricingPlan::query()->withTrashed()->where('slug', $plan['slug'])->exists()) {
                continue;
            }

            PricingPlan::create([
                'description' => self::TERMS,
                'billing_period' => BillingPeriod::Monthly,
                'currency' => 'PKR',
                'is_popular' => false,
                'badge_text' => null,
                'cta_text' => 'Choose Plan',
                'cta_url' => '/#contact',
                'status' => PricingPlanStatus::Published,
                'is_featured' => false, // featured re-orders the homepage; keep the popular plan in the middle
                'display_order' => $order,
                'seo_title' => "{$plan['name']} Nail Membership",
                'seo_description' => $plan['short_description'],
                ...$plan,
            ]);
        }
    }
}
