<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\PricingPlan;
use Database\Seeders\MembershipPlansSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The three membership plans are site content seeded on a live database, so
 * re-running the seeder must never clobber what the owner changed.
 */
class MembershipPlansSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_publishes_three_monthly_plans_with_the_popular_one_in_the_middle(): void
    {
        $this->seed(MembershipPlansSeeder::class);

        $plans = $this->getJson('/api/v1/public/pricing')->assertOk()->json('data');

        $this->assertSame(['Glow Essentials', 'Trendsetter', 'Luxe VIP'], array_column($plans, 'name'));
        $this->assertEquals([3000, 6500, 12000], array_column($plans, 'price'));
        $this->assertSame(['monthly'], array_values(array_unique(array_column($plans, 'billing_period'))));
        $this->assertSame([false, true, false], array_column($plans, 'is_popular'));
        $this->assertSame('Most Popular', $plans[1]['badge_text']);
        $this->assertNotEmpty($plans[2]['features']);
    }

    public function test_re_running_keeps_the_owners_edits_and_deletions(): void
    {
        $this->seed(MembershipPlansSeeder::class);
        PricingPlan::query()->where('slug', 'trendsetter')->update(['price' => 7000]);
        PricingPlan::query()->where('slug', 'luxe-vip')->first()->delete();

        $this->seed(MembershipPlansSeeder::class);

        $this->assertSame(3, PricingPlan::withTrashed()->count());
        $this->assertEquals(7000, PricingPlan::query()->where('slug', 'trendsetter')->value('price'));
        $this->assertTrue(PricingPlan::withTrashed()->where('slug', 'luxe-vip')->first()->trashed());
    }
}
