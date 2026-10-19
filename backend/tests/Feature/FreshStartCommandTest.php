<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Category;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\Service;
use App\Models\Staff;
use App\Models\StaffWorkingHour;
use App\Models\Testimonial;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * `salon:fresh-start` empties the tryout (sales, staff, logins, extra
 * branches) for a new salon — and must never lose a service or a deal, the
 * categories, or the website.
 */
class FreshStartCommandTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private Branch $city;

    private Service $salonService;

    private Service $cityDeal;

    protected function setUp(): void
    {
        parent::setUp();

        $this->owner = User::factory()->create(['email' => 'owner@salon.test']);
        $this->city = Branch::factory()->create(['code' => 'CITY', 'name' => 'City Branch']);

        $this->salonService = Service::factory()->create(['name' => 'Gel Overlay', 'category' => 'Gel Color & Designs']);
        $this->cityDeal = Service::factory()->forBranch($this->city)->create(['name' => 'Bridal Package', 'category' => Service::DEALS_CATEGORY]);
        Service::factory()->forBranch($this->city)->create(['name' => 'City Only Add-On', 'category' => 'Add-Ons']);

        // Tryout activity in both branches.
        foreach ([$this->defaultBranch, $this->city] as $branch) {
            $staff = Staff::factory()->create(['branch_id' => $branch->id]);
            $this->ringUp($branch, $staff);
            StaffWorkingHour::create(['staff_id' => $staff->id, 'day_of_week' => 1, 'start_time' => '11:00:00', 'end_time' => '23:00:00', 'is_available' => true]);
            Expense::factory()->create(['branch_id' => $branch->id]);
            User::factory()->branchAdmin($branch)->create()->createToken('admin-panel-session');
        }
    }

    public function test_dry_run_only_reports(): void
    {
        $services = Service::query()->withoutGlobalScopes()->count();

        $this->artisan('salon:fresh-start --keep-branch=MAIN')->expectsOutputToContain('Dry run')->assertSuccessful();

        $this->assertSame(2, Branch::query()->count());
        $this->assertSame(1, Staff::query()->withoutGlobalScopes()->where('branch_id', $this->city->id)->count());
        $this->assertSame($services, Service::query()->withoutGlobalScopes()->count());
        $this->assertGreaterThan(1, User::query()->count());
    }

    public function test_it_empties_the_tryout_and_keeps_every_service_and_deal(): void
    {
        $servicesBefore = Service::query()->withoutGlobalScopes()->count();
        // The services above already created their categories (Service::booted()); one has a picture.
        $category = Category::query()->where('name', 'Add-Ons')->firstOrFail();
        $category->update(['image_path' => 'categories/x.webp']);
        $testimonial = Testimonial::factory()->create();
        $testimonialCustomer = $testimonial->customer_id;
        Customer::factory()->count(2)->create();

        $this->artisan('salon:fresh-start --keep-branch=MAIN --force')->assertSuccessful();

        // Gone: sales, staff, extra branches, every non-owner login and its sessions.
        foreach (['payments', 'invoice_items', 'invoices', 'bookings', 'expenses', 'staff', 'staff_working_hours', 'staff_service', 'activity_logs'] as $table) {
            $this->assertSame(0, DB::table($table)->count(), "{$table} left behind");
        }
        $this->assertSame(['MAIN'], DB::table('branches')->pluck('code')->all());
        $this->assertSame(['owner@salon.test'], DB::table('users')->pluck('email')->all());
        $this->assertSame(0, DB::table('personal_access_tokens')->count());
        $this->assertSame([$testimonialCustomer], DB::table('customers')->pluck('id')->all(), 'only the customer behind a testimonial stays');

        // Kept: every service and deal — the city branch's own now sit on the salon menu.
        $this->assertSame($servicesBefore, Service::query()->withoutGlobalScopes()->count());
        $this->assertNull($this->cityDeal->fresh()->branch_id);
        $this->assertNull(Service::query()->withoutGlobalScopes()->where('name', 'City Only Add-On')->value('branch_id'));
        $this->assertNotNull($this->salonService->fresh());
        $this->assertNotNull($category->fresh()->image_path, 'categories and their pictures stay');
        $this->assertNotNull(Testimonial::query()->find($testimonial->id));
    }

    public function test_other_logins_can_be_kept_and_land_on_the_kept_branch(): void
    {
        $manager = User::factory()->branchAdmin($this->city)->create(['email' => 'manager@salon.test']);

        $this->artisan('salon:fresh-start --keep-branch=MAIN --keep-user=Manager@Salon.test --force')->assertSuccessful();

        $this->assertEqualsCanonicalizing(['owner@salon.test', 'manager@salon.test'], DB::table('users')->pluck('email')->all());
        $this->assertSame($this->defaultBranch->id, $manager->fresh()->branch_id);
    }

    public function test_every_branch_can_be_removed_and_the_system_still_runs(): void
    {
        $servicesBefore = Service::query()->withoutGlobalScopes()->count();

        Storage::fake('public');
        Storage::disk('public')->put('staff/old.webp', 'x');
        Staff::query()->withoutGlobalScopes()->first()->update(['photo_path' => 'staff/old.webp']);

        $this->artisan('salon:fresh-start --keep-branch=none --force')->assertSuccessful();

        Storage::disk('public')->assertMissing('staff/old.webp');
        $this->assertSame(0, DB::table('branches')->count());
        $this->assertSame(['owner@salon.test'], DB::table('users')->pluck('email')->all());
        $this->assertSame($servicesBefore, Service::query()->withoutGlobalScopes()->count());
        $this->assertSame(0, Service::query()->withoutGlobalScopes()->whereNotNull('branch_id')->count());

        // The website and the owner's panel work on the empty system.
        $this->getJson('/api/v1/public/branches')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/public/staff')->assertOk()->assertJsonCount(0, 'data');
        $this->assertGreaterThan(0, count($this->getJson('/api/v1/public/services')->assertOk()->json('data')));

        // And the new salon can start by creating its first branch.
        Sanctum::actingAs($this->owner, ['*']);
        $this->getJson('/api/v1/branches')->assertOk();
        $this->postJson('/api/v1/branches', ['name' => 'First Branch', 'code' => 'FIRST'])->assertStatus(201);
    }

    public function test_a_branch_login_cannot_be_kept_when_no_branch_is_left(): void
    {
        User::factory()->branchAdmin($this->city)->create(['email' => 'manager@salon.test']);

        $this->artisan('salon:fresh-start --keep-branch=none --keep-user=manager@salon.test --force')->assertFailed();

        $this->assertSame(2, Branch::query()->count());
    }

    public function test_the_branch_to_keep_can_be_chosen(): void
    {
        $this->artisan('salon:fresh-start --keep-branch=CITY --force')->assertSuccessful();

        $this->assertSame(['CITY'], DB::table('branches')->pluck('code')->all());
    }

    public function test_it_refuses_unknown_inputs_and_changes_nothing(): void
    {
        $this->artisan('salon:fresh-start --keep-branch=MAIN --keep-user=nobody@salon.test --force')->assertFailed();
        $this->artisan('salon:fresh-start --keep-branch=NOPE --force')->assertFailed();
        // With several branches, which one survives is never guessed.
        $this->artisan('salon:fresh-start --force')->expectsOutputToContain('--keep-branch=CODE')->assertFailed();

        $this->assertSame(2, Branch::query()->count());
        $this->assertSame(1, Staff::query()->withoutGlobalScopes()->where('branch_id', $this->city->id)->count());
    }

    public function test_it_will_not_run_without_a_super_admin(): void
    {
        $this->owner->delete();

        $this->artisan('salon:fresh-start --keep-branch=MAIN --force')->assertFailed();

        $this->assertSame(2, Branch::query()->count());
    }

    /** A sale through the real POS checkout, so invoices, items and payments exist. */
    private function ringUp(Branch $branch, Staff $staff): void
    {
        $till = User::factory()->posUser($branch)->create();
        $till->createToken('pos-device');
        Sanctum::actingAs($till, ['*']);
        $service = Service::factory()->create(['price' => 2000, 'discount_price' => null]);

        $this->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => [$service->uuid], 'staff_uuid' => $staff->uuid, 'payment_method' => 'cash'], $branch))->assertStatus(201);
    }
}
