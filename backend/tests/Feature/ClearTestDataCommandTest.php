<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Expense;
use App\Models\Product;
use App\Models\Service;
use App\Models\Staff;
use App\Models\StaffAttendance;
use App\Models\StaffWorkingHour;
use App\Models\Testimonial;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * `data:clear-test` resets a tried-out salon to zero for go-live: every
 * transaction goes, the menu, branches, staff, logins and website stay.
 */
class ClearTestDataCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_dry_run_changes_nothing(): void
    {
        $this->ringUp();

        $this->artisan('data:clear-test')->expectsOutputToContain('Dry run')->assertSuccessful();

        $this->assertSame(1, DB::table('invoices')->count());
        $this->assertSame(1, DB::table('customers')->count());
    }

    public function test_force_wipes_activity_and_keeps_the_salon_set_up(): void
    {
        $this->ringUp();
        Expense::factory()->create(['branch_id' => $this->defaultBranch->id]);
        $staff = Staff::factory()->create(['branch_id' => $this->defaultBranch->id]);
        StaffAttendance::create(['staff_id' => $staff->id, 'date' => now()->toDateString(), 'status' => 'present']);
        $fan = Customer::factory()->create(['name' => 'Happy Client']);
        Testimonial::factory()->create(['customer_id' => $fan->id]);
        $kept = [
            'services' => DB::table('services')->count(),
            'branches' => DB::table('branches')->count(),
            'staff' => DB::table('staff')->count(),
            'users' => DB::table('users')->count(),
            'testimonials' => DB::table('testimonials')->count(),
        ];

        $this->artisan('data:clear-test --force')->assertSuccessful();

        foreach (['payments', 'invoice_items', 'invoices', 'bookings', 'reviews', 'expenses', 'staff_attendances', 'activity_logs'] as $table) {
            $this->assertSame(0, DB::table($table)->count(), "{$table} not wiped");
        }
        // Only the testimonial's customer survives.
        $this->assertSame(['Happy Client'], DB::table('customers')->pluck('name')->all());
        foreach ($kept as $table => $count) {
            $this->assertSame($count, DB::table($table)->count(), "{$table} should be kept");
        }

        // Dashboards are back to zero and invoice numbering restarts.
        $this->actingAsSuperAdmin();
        $this->getJson('/api/v1/kiosk/dashboard')->assertOk()->assertJsonPath('data.today.bills', 0);
        $year = now()->year;
        $this->assertSame("MAIN-{$year}-00001", $this->ringUp());
    }

    public function test_staff_flag_also_removes_the_team_and_keeps_everything_else(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('staff/a.webp', 'x');
        $this->ringUp();
        $staff = Staff::factory()->create(['branch_id' => $this->defaultBranch->id, 'photo_path' => 'staff/a.webp']);
        StaffWorkingHour::create(['staff_id' => $staff->id, 'day_of_week' => 1, 'start_time' => '11:00:00', 'end_time' => '23:00:00', 'is_available' => true]);
        Product::factory()->forBranch($this->defaultBranch)->create(['stock_quantity' => 7]);
        $kept = [
            'services' => DB::table('services')->count(),
            'products' => DB::table('products')->count(),
            'branches' => DB::table('branches')->count(),
            'users' => DB::table('users')->count(),
        ];

        // Without the flag the team stays; the dry run with it says what would go.
        $this->artisan('data:clear-test --force')->assertSuccessful();
        $this->assertSame(2, DB::table('staff')->count(), 'the sale staff member and this one');
        $this->artisan('data:clear-test --staff')->expectsOutputToContain('staff (the team)')->assertSuccessful();
        $this->assertSame(2, DB::table('staff')->count(), 'a dry run removes nothing');

        $this->artisan('data:clear-test --staff --force')->assertSuccessful();

        foreach (['staff', 'staff_working_hours', 'staff_service', 'invoices', 'bookings', 'customers', 'activity_logs'] as $table) {
            $this->assertSame(0, DB::table($table)->count(), "{$table} not wiped");
        }
        Storage::disk('public')->assertMissing('staff/a.webp');
        foreach ($kept as $table => $count) {
            $this->assertSame($count, DB::table($table)->count(), "{$table} should be kept");
        }
        $this->assertSame(7, DB::table('products')->value('stock_quantity'));

        // The website's team list is empty, and the dashboard is back to zero.
        $this->getJson('/api/v1/public/staff')->assertOk()->assertJsonCount(0, 'data');
        $this->actingAsSuperAdmin();
        $this->getJson('/api/v1/kiosk/dashboard')->assertOk()->assertJsonPath('data.today.bills', 0);
    }

    /** One POS sale through the real checkout (invoice, lines, payment, booking, customer); returns the invoice number. */
    private function ringUp(): string
    {
        Sanctum::actingAs(User::factory()->posUser($this->defaultBranch)->create(), ['*']);
        $service = Service::factory()->create(['price' => 2000, 'discount_price' => null]);

        return $this->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => [$service->uuid]]))
            ->assertStatus(201)
            ->json('data.invoice.invoice_number');
    }
}
