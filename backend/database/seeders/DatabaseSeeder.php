<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

/**
 * `php artisan db:seed` — the one command for a fresh install.
 *
 * Always seeds what a live salon needs to start: the Super Admin login, the
 * branches with their Branch Admin (POS) logins, the shared nail-service
 * menu and deals, the membership plans, and the website's CMS content. Configure the real values
 * first via the SEED_* variables in .env (see .env.production.example).
 *
 * Demo data (staff, customers, a year of bookings and sales per branch,
 * blog/FAQ/marketing samples) only runs with SEED_DEMO_DATA=true — keep it
 * off for production.
 *
 * Every seeder here is individually re-runnable (--class=...), but the order
 * below matters: branches before anything branch-owned, the service menu
 * before demo bookings, demo staff before the CMS seeder features some.
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            AdminUserSeeder::class,
            BranchSeeder::class,
            PriceGuideServicesSeeder::class,
            DealsPackagesSeeder::class,
            MembershipPlansSeeder::class,
        ]);

        if (filter_var(env('SEED_DEMO_DATA', false), FILTER_VALIDATE_BOOLEAN)) {
            $this->call([
                DemoDataSeeder::class,
                FinanceSeeder::class,
                ContentMarketingSeeder::class,
                WebsiteContentSeeder::class,
            ]);
        }

        // Last: it features a few of whatever staff/testimonials exist by now.
        $this->call(WebsiteCmsSeeder::class);
    }
}
