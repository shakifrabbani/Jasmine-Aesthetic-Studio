<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Branch;
use App\Models\Category;
use App\Models\Service;
use App\Models\Staff;
use App\Models\StaffWorkingHour;
use App\Models\WebsiteSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * The salon menu (Super Admin) is the website's default and is offered at
 * every branch. Each Branch Admin runs their own branch's menu on top: their
 * own price for — or hiding — a salon item, and items only their branch
 * offers. Website booking, the till and the admin forms all follow it.
 */
class BranchMenuTest extends TestCase
{
    use RefreshDatabase;

    private Branch $city;

    protected function setUp(): void
    {
        parent::setUp();
        $this->city = Branch::factory()->create(['code' => 'CITY', 'name' => 'City Branch']);
        // Services are added under one of the admin's categories.
        Category::query()->create(['name' => 'Nail Art', 'slug' => 'nail-art', 'status' => 'published']);
    }

    private function salonItem(array $attributes = []): Service
    {
        return Service::factory()->create(array_merge(['name' => 'Gel Manicure', 'category' => 'Gel Polish', 'price' => 3500, 'discount_price' => null], $attributes));
    }

    private function servicePayload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Bridal Henna Nails', 'category' => 'Nail Art', 'price' => 6000,
            'duration_minutes' => 90, 'status' => 'published',
        ], $overrides);
    }

    /** @return array<string, array<string, mixed>> uuid => item */
    private function menu(string $query = ''): array
    {
        return collect($this->getJson('/api/v1/services?per_page=100'.$query)->assertOk()->json('data'))->keyBy('uuid')->all();
    }

    /** @return array<string, array<string, mixed>> uuid => item */
    private function publicMenu(?Branch $branch = null): array
    {
        $url = '/api/v1/public/services'.($branch ? '?branch='.$branch->uuid : '');

        return collect($this->getJson($url)->assertOk()->json('data'))->keyBy('uuid')->all();
    }

    private function bookable(Branch $branch): Staff
    {
        $staff = Staff::factory()->create(['branch_id' => $branch->id]);
        foreach (range(0, 6) as $day) {
            StaffWorkingHour::query()->create(['staff_id' => $staff->id, 'day_of_week' => $day, 'start_time' => '09:00:00', 'end_time' => '21:00:00', 'is_available' => true]);
        }

        return $staff;
    }

    public function test_every_branch_starts_with_the_salon_menu(): void
    {
        $item = $this->salonItem();

        $this->actingAsBranchAdmin($this->defaultBranch);
        $this->assertArrayHasKey($item->uuid, $this->menu());
        $this->assertSame('salon', $this->menu()[$item->uuid]['scope']);

        $this->actingAsBranchAdmin($this->city);
        $this->assertArrayHasKey($item->uuid, $this->menu());
    }

    public function test_branch_admin_adds_an_item_only_their_branch_offers(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $uuid = $this->postJson('/api/v1/services', $this->servicePayload(['branch_uuid' => $this->city->uuid]))
            ->assertStatus(201)
            ->json('data.uuid');

        $this->assertSame($this->defaultBranch->id, Service::query()->where('uuid', $uuid)->value('branch_id'), 'always their own branch');
        $this->assertSame('branch', $this->menu()[$uuid]['scope']);

        // Not the website's default menu, not another branch's.
        $this->assertArrayNotHasKey($uuid, $this->publicMenu());
        $this->assertArrayHasKey($uuid, $this->publicMenu($this->defaultBranch));
        $this->assertArrayNotHasKey($uuid, $this->publicMenu($this->city));

        $this->actingAsBranchAdmin($this->city);
        $this->assertArrayNotHasKey($uuid, $this->menu());
        $this->putJson("/api/v1/services/{$uuid}", $this->servicePayload(['name' => 'Taken']))->assertStatus(404);
        $this->deleteJson("/api/v1/services/{$uuid}")->assertStatus(404);
    }

    public function test_branch_admin_edits_and_deletes_their_own_items(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $own = Service::factory()->forBranch($this->defaultBranch)->create();

        $this->putJson("/api/v1/services/{$own->uuid}", $this->servicePayload(['name' => 'Chrome Bridal Set', 'price' => 7000]))
            ->assertOk()
            ->assertJsonPath('data.name', 'Chrome Bridal Set')
            ->assertJsonPath('data.price', 7000);

        $this->deleteJson("/api/v1/services/{$own->uuid}")->assertOk();
        $this->assertSoftDeleted($own);
    }

    public function test_branch_admin_cannot_change_or_delete_a_salon_item_itself(): void
    {
        $item = $this->salonItem();
        $this->actingAsBranchAdmin($this->defaultBranch);

        $this->putJson("/api/v1/services/{$item->uuid}", $this->servicePayload())->assertStatus(403);
        $this->deleteJson("/api/v1/services/{$item->uuid}")->assertStatus(403);
        $this->assertSame('Gel Manicure', $item->fresh()->name);
    }

    public function test_a_branch_price_applies_only_at_that_branch(): void
    {
        $item = $this->salonItem(['price' => 3500, 'discount_price' => 3000]);
        $this->actingAsBranchAdmin($this->defaultBranch);

        $this->putJson("/api/v1/services/{$item->uuid}/branch-settings", ['price' => 4000, 'discount_price' => null])
            ->assertOk()
            ->assertJsonPath('data.price', 4000)
            ->assertJsonPath('data.effective_price', 4000)
            ->assertJsonPath('data.base_price', 3500)
            ->assertJsonPath('data.at_branch.has_price_override', true);

        $this->assertSame(4000, $this->publicMenu($this->defaultBranch)[$item->uuid]['effective_price']);
        $this->assertSame(3000, $this->publicMenu($this->city)[$item->uuid]['effective_price'], 'other branches keep the salon price');
        $this->assertSame(3000, $this->publicMenu()[$item->uuid]['effective_price'], 'the website default is unchanged');
        $this->assertSame(3500.0, (float) $item->fresh()->price);
    }

    public function test_a_sale_price_must_undercut_the_branch_price(): void
    {
        $item = $this->salonItem(['price' => 3500]);
        $this->actingAsBranchAdmin($this->defaultBranch);

        $this->putJson("/api/v1/services/{$item->uuid}/branch-settings", ['price' => 3000, 'discount_price' => 3200])
            ->assertStatus(422)
            ->assertJsonValidationErrors('discount_price');
    }

    public function test_hiding_a_salon_item_removes_it_from_that_branch_only(): void
    {
        $item = $this->salonItem();
        $this->actingAsBranchAdmin($this->defaultBranch);

        $this->putJson("/api/v1/services/{$item->uuid}/branch-settings", ['is_hidden' => true])->assertOk();

        $this->assertArrayNotHasKey($item->uuid, $this->menu());
        $this->assertTrue($this->menu('&include_hidden=1')[$item->uuid]['at_branch']['is_hidden'], 'still manageable');
        $this->assertArrayNotHasKey($item->uuid, $this->publicMenu($this->defaultBranch));
        $this->assertArrayHasKey($item->uuid, $this->publicMenu($this->city));
        $this->assertArrayHasKey($item->uuid, $this->publicMenu());

        $this->deleteJson("/api/v1/services/{$item->uuid}/branch-settings")->assertOk()->assertJsonPath('data.at_branch.is_hidden', false);
        $this->assertArrayHasKey($item->uuid, $this->publicMenu($this->defaultBranch));
    }

    public function test_website_booking_follows_the_chosen_branchs_menu_and_price(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-10-05 10:00:00'));
        // Branches use the salon-wide hours unless they set their own.
        WebsiteSetting::query()->create([
            'salon_name' => 'Trending Nail Bar',
            'business_hours' => collect(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'])
                ->mapWithKeys(fn (string $day) => [$day => ['open' => '10:00', 'close' => '21:00', 'closed' => false]])
                ->all(),
        ]);
        $item = $this->salonItem(['price' => 3500]);
        $hidden = $this->salonItem(['name' => 'Paraffin Add-on', 'price' => 800]);
        $this->bookable($this->defaultBranch);
        $this->bookable($this->city);

        $this->actingAsBranchAdmin($this->defaultBranch);
        $this->putJson("/api/v1/services/{$item->uuid}/branch-settings", ['price' => 4200])->assertOk();
        $this->putJson("/api/v1/services/{$hidden->uuid}/branch-settings", ['is_hidden' => true])->assertOk();
        app('auth')->forgetGuards();

        $book = fn (Branch $branch, Service $service) => $this->postJson('/api/v1/public/appointments', [
            'branch_uuid' => $branch->uuid, 'name' => 'Hira', 'phone' => '03001112233',
            'scheduled_at' => '2026-10-06 15:00:00', 'service_uuids' => [$service->uuid],
        ]);

        $book($this->defaultBranch, $item)->assertStatus(201);
        $booking = Booking::query()->latest('id')->firstOrFail();
        $this->assertSame($this->defaultBranch->id, $booking->branch_id);
        $this->assertSame(4200.0, (float) $booking->price, "the Main Branch's price");

        $book($this->city, $item)->assertStatus(201);
        $this->assertSame(3500.0, (float) Booking::query()->latest('id')->firstOrFail()->price, "the City Branch's (salon) price");

        $book($this->defaultBranch, $hidden)->assertStatus(422)->assertJsonValidationErrors('service_uuid');
        $book($this->city, $hidden)->assertStatus(201);

        // The booking shows in the chosen branch's admin, not the other's.
        $this->actingAsBranchAdmin($this->city);
        $this->assertCount(2, $this->getJson('/api/v1/appointments')->json('data'));
        Carbon::setTestNow();
    }

    public function test_the_till_sells_at_branch_prices_and_only_its_own_menu(): void
    {
        $item = $this->salonItem(['price' => 3500]);
        $cityOnly = Service::factory()->forBranch($this->city)->create(['price' => 9000]);

        $this->actingAsBranchAdmin($this->defaultBranch);
        $this->putJson("/api/v1/services/{$item->uuid}/branch-settings", ['price' => 4000])->assertOk();

        $this->actingAsPosUser($this->defaultBranch);
        $this->postJson('/api/v1/pos/checkout', ['name' => 'Walk-in', 'service_uuids' => [$item->uuid], 'payment_method' => 'cash'])
            ->assertStatus(201)
            ->assertJsonPath('data.invoice.total', 4000);

        $this->postJson('/api/v1/pos/checkout', ['name' => 'Walk-in', 'service_uuids' => [$cityOnly->uuid], 'payment_method' => 'cash'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('service_uuid');
    }

    public function test_a_till_cannot_change_the_menu(): void
    {
        $item = $this->salonItem();
        $this->actingAsPosUser($this->defaultBranch);

        $this->postJson('/api/v1/services', $this->servicePayload())->assertStatus(403);
        $this->putJson("/api/v1/services/{$item->uuid}/branch-settings", ['is_hidden' => true])->assertStatus(403);
    }

    public function test_the_super_admins_catalogue_is_the_salon_menu_only(): void
    {
        $item = $this->salonItem();
        $own = Service::factory()->forBranch($this->city)->create();

        $this->actingAsSuperAdmin();
        $salon = $this->menu('&catalogue=salon');
        $this->assertArrayHasKey($item->uuid, $salon);
        $this->assertArrayNotHasKey($own->uuid, $salon);

        // Focused on a branch: that branch's menu, and its settings to manage.
        $focused = collect($this->withHeader('X-Branch', $this->city->uuid)->getJson('/api/v1/services?per_page=100')->json('data'))->keyBy('uuid');
        $this->assertTrue($focused->has($own->uuid));
        $this->withHeader('X-Branch', $this->city->uuid)
            ->putJson("/api/v1/services/{$item->uuid}/branch-settings", ['price' => 5000])
            ->assertOk();
        $this->assertSame(5000, $this->publicMenu($this->city)[$item->uuid]['effective_price']);

        // And can add straight to one branch's menu.
        $this->postJson('/api/v1/services', $this->servicePayload(['branch_uuid' => $this->city->uuid]))
            ->assertStatus(201)
            ->assertJsonPath('data.scope', 'branch');
    }

    public function test_super_admin_edits_a_salon_item_while_focused_on_a_branch(): void
    {
        // No duration, as most of the client's menu was entered.
        $item = $this->salonItem(['price' => 3500, 'duration_minutes' => null]);
        $this->actingAsSuperAdmin();
        $this->withHeader('X-Branch', $this->city->uuid)
            ->putJson("/api/v1/services/{$item->uuid}/branch-settings", ['price' => 5000])
            ->assertOk();

        // The admin form sends a blank field as "" (multipart has no null).
        $this->withHeader('X-Branch', $this->city->uuid)
            ->putJson("/api/v1/services/{$item->uuid}", $this->servicePayload(['name' => 'Gel Manicure Deluxe', 'price' => 4000, 'duration_minutes' => '', 'discount_price' => '']))
            ->assertOk()
            ->assertJsonPath('data.scope', 'salon')
            ->assertJsonPath('data.base_price', 4000);

        $item->refresh();
        $this->assertSame('Gel Manicure Deluxe', $item->name);
        $this->assertNull($item->duration_minutes);
        $this->assertNull($item->branch_id);
        // The salon price moved; City keeps the price it set for itself.
        $this->assertSame(4000, $this->publicMenu()[$item->uuid]['effective_price']);
        $this->assertSame(5000, $this->publicMenu($this->city)[$item->uuid]['effective_price']);
    }

    public function test_branch_settings_need_a_branch(): void
    {
        $item = $this->salonItem();
        $this->actingAsSuperAdmin();

        $this->putJson("/api/v1/services/{$item->uuid}/branch-settings", ['price' => 1000])->assertStatus(422);
    }

    public function test_a_branch_with_its_own_menu_items_cannot_be_deleted(): void
    {
        Service::factory()->forBranch($this->city)->create();
        $this->actingAsSuperAdmin();

        $this->deleteJson("/api/v1/branches/{$this->city->uuid}")->assertStatus(422)->assertJsonValidationErrors('branch');
    }
}
