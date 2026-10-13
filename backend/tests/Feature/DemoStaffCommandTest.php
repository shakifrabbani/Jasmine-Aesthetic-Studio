<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Console\Commands\DemoStaffCommand;
use App\Models\Branch;
use App\Models\Service;
use App\Models\Staff;
use App\Models\StaffWorkingHour;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * `php artisan demo:staff` fills the website's team with placeholders on a
 * live site — so it must only ever add/remove its own rows.
 */
class DemoStaffCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_adds_a_bookable_team_across_branches_without_touching_real_staff(): void
    {
        $city = Branch::factory()->create();
        foreach (['Nail Extensions', 'Nail Art', 'Gel Polish', 'Pedicures', 'Manicures', 'Nail Care & Add-ons'] as $category) {
            Service::factory()->create(['category' => $category, 'status' => 'published']);
        }
        $real = Staff::factory()->create(['branch_id' => $this->defaultBranch->id, 'name' => 'Real Artist', 'status' => 'active']);

        $this->artisan('demo:staff')->assertSuccessful();
        $this->artisan('demo:staff')->assertSuccessful(); // re-running adds nothing

        $demo = Staff::query()->where('email', 'like', '%@'.DemoStaffCommand::EMAIL_DOMAIN)->get();
        $this->assertCount(8, $demo);
        $this->assertSame([$this->defaultBranch->id, $city->id], $demo->pluck('branch_id')->unique()->sort()->values()->all());
        $this->assertSame(4, $demo->where('is_featured', true)->count());
        $this->assertSame('Nail Extensions', $demo->firstWhere('name', 'Hira Javed')->specialization);
        // Mon–Sat schedules, so availability checks have something to work with.
        $this->assertSame(48, StaffWorkingHour::query()->whereIn('staff_id', $demo->pluck('id'))->count());
        $this->assertSame('Real Artist', $real->fresh()->name);

        // On the website: the team section and the booking form's artist list.
        $this->getJson('/api/v1/public/staff')->assertOk()->assertJsonCount(9, 'data');
        $nailArt = Service::query()->where('category', 'Nail Art')->first();
        $artists = $this->getJson("/api/v1/public/staff?service[]={$nailArt->uuid}")->json('data');
        $this->assertEqualsCanonicalizing(['Mahnoor Ali', 'Zoya Imran'], array_column($artists, 'name'));
    }

    public function test_purge_deletes_the_demo_team_and_its_schedules_for_good(): void
    {
        $real = Staff::factory()->create(['branch_id' => $this->defaultBranch->id, 'status' => 'active']);
        $this->artisan('demo:staff')->assertSuccessful();
        $this->artisan('demo:staff --remove')->assertSuccessful(); // already soft-deleted ones go too

        $this->artisan('demo:staff --remove --purge')->assertSuccessful();

        $this->assertSame(0, Staff::withTrashed()->where('email', 'like', '%@'.DemoStaffCommand::EMAIL_DOMAIN)->count());
        $this->assertSame(0, StaffWorkingHour::query()->count());
        $this->assertNotNull($real->fresh());
    }

    public function test_remove_takes_only_the_demo_team_off_and_re_adding_restores_it(): void
    {
        Staff::factory()->create(['branch_id' => $this->defaultBranch->id, 'status' => 'active']);
        $this->artisan('demo:staff')->assertSuccessful();

        $this->artisan('demo:staff --remove')->assertSuccessful();
        $this->getJson('/api/v1/public/staff')->assertOk()->assertJsonCount(1, 'data');
        $this->assertSame(8, Staff::onlyTrashed()->count());

        $this->artisan('demo:staff')->assertSuccessful();
        $this->assertSame(9, Staff::query()->count());
        $this->assertSame(8, Staff::withTrashed()->where('email', 'like', '%@'.DemoStaffCommand::EMAIL_DOMAIN)->count());
    }
}
