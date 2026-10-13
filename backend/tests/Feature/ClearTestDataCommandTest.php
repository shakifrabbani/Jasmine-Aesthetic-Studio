<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Expense;
use App\Models\Service;
use App\Models\Staff;
use App\Models\StaffAttendance;
use App\Models\Testimonial;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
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

    /** One POS sale through the real checkout (invoice, lines, payment, booking, customer); returns the invoice number. */
    private function ringUp(): string
    {
        Sanctum::actingAs(User::factory()->posUser($this->defaultBranch)->create(), ['*']);
        $service = Service::factory()->create(['price' => 2000, 'discount_price' => null]);

        return $this->postJson('/api/v1/pos/checkout', ['name' => 'Test Client', 'phone' => '03001234567', 'service_uuids' => [$service->uuid]])
            ->assertStatus(201)
            ->json('data.invoice.invoice_number');
    }
}
