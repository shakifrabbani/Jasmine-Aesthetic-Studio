<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Branch;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Service;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * A Branch Admin's home screen is their till's dashboard — only POS bills,
 * only their branch. The salon-wide dashboard belongs to the Super Admin.
 */
class PosDashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_salon_wide_dashboard_is_the_super_admins_only(): void
    {
        $this->actingAsBranchAdmin();

        foreach (['stats', 'revenue', 'payment-methods', 'recent-customers', 'recent-bookings', 'activities', 'calendar'] as $panel) {
            $this->getJson("/api/v1/dashboard/{$panel}")->assertStatus(403);
        }

        $this->actingAsSuperAdmin();
        $this->getJson('/api/v1/dashboard/stats')->assertOk();
    }

    public function test_a_till_login_cannot_read_the_pos_dashboard(): void
    {
        $this->actingAsPosUser();

        $this->getJson('/api/v1/kiosk/dashboard')->assertStatus(403);
    }

    public function test_branch_admin_sees_only_their_own_tills_sales(): void
    {
        $artist = Staff::factory()->create(['branch_id' => $this->defaultBranch->id, 'name' => 'Sana']);
        $gel = Service::factory()->create(['name' => 'Gel Manicure', 'price' => 2500, 'discount_price' => null]);
        $art = Service::factory()->create(['name' => 'Nail Art', 'price' => 1500, 'discount_price' => null]);

        // Two bills on this branch's till (cash + card), served by Sana...
        $till = User::factory()->posUser($this->defaultBranch)->create(['name' => 'Main Till']);
        $this->ringUp($till, [
            ['service_uuids' => [$gel->uuid, $art->uuid], 'payment_method' => 'cash', 'staff_uuid' => $artist->uuid],
            ['service_uuids' => [$gel->uuid], 'payment_method' => 'card', 'staff_uuid' => $artist->uuid],
        ]);
        // ...one more that gets voided, which must not count as a sale...
        $voided = $this->ringUp($till, [['service_uuids' => [$art->uuid], 'payment_method' => 'cash']]);
        $this->actingAsBranchAdmin();
        $this->postJson("/api/v1/invoices/{$voided[0]}/void", ['reason' => 'Rung up twice'])->assertOk();

        // ...a bill made by hand in the admin panel (not the till)...
        Invoice::factory()->create(['branch_id' => $this->defaultBranch->id, 'source' => 'admin', 'total' => 9999]);
        // ...and another branch's till.
        $this->ringUp(User::factory()->posUser(Branch::factory()->create())->create(), [['service_uuids' => [$gel->uuid], 'payment_method' => 'cash']]);

        $this->actingAsBranchAdmin();
        $data = $this->getJson('/api/v1/kiosk/dashboard')->assertOk()->json('data');

        $this->assertSame($this->defaultBranch->uuid, $data['branch']['uuid']);
        $this->assertEquals(6500, $data['today']['sales']);
        $this->assertSame(2, $data['today']['bills']);
        $this->assertEquals(3250, $data['today']['average_bill']);
        $this->assertSame(1, $data['today']['voided']);
        $this->assertEquals(6500, $data['month_sales']);

        $methods = collect($data['by_method'])->keyBy('method');
        $this->assertEquals(4000, $methods['cash']['amount']);
        $this->assertEquals(2500, $methods['card']['amount']);

        $this->assertCount(14, $data['daily']);
        $this->assertSame(now()->toDateString(), end($data['daily'])['date']);
        $this->assertEquals(6500, end($data['daily'])['sales']);
        $this->assertEquals(0, $data['daily'][0]['sales']);

        $this->assertSame('Gel Manicure', $data['top_items'][0]['description']);
        $this->assertSame(2, $data['top_items'][0]['quantity']);

        $this->assertEquals([['name' => 'Main Till', 'bills' => 2, 'sales' => 6500]], $data['by_cashier']);
        $this->assertSame('Sana', $data['by_staff'][0]['name']);
        $this->assertSame(3, $data['by_staff'][0]['services']);

        // Latest bills include the voided one, flagged as such.
        $this->assertCount(3, $data['recent_sales']);
        $this->assertTrue(collect($data['recent_sales'])->firstWhere('uuid', $voided[0])['is_voided']);
    }

    public function test_super_admin_opening_a_branch_sees_that_branchs_pos_dashboard(): void
    {
        $other = Branch::factory()->create();
        $service = Service::factory()->create(['price' => 2000, 'discount_price' => null]);
        $this->ringUp(User::factory()->posUser($this->defaultBranch)->create(), [['service_uuids' => [$service->uuid]]]);
        $this->ringUp(User::factory()->posUser($other)->create(), [['service_uuids' => [$service->uuid]], ['service_uuids' => [$service->uuid]]]);

        $this->actingAsSuperAdmin();

        // Branch opened (topbar focus → X-Branch): exactly that branch, as its admin sees it.
        $data = $this->withHeader('X-Branch', $other->uuid)->getJson('/api/v1/kiosk/dashboard')->assertOk()->json('data');
        $this->assertSame($other->uuid, $data['branch']['uuid']);
        $this->assertEquals(4000, $data['today']['sales']);
        $this->assertSame(2, $data['today']['bills']);

        // "All branches": every till together.
        $this->withHeader('X-Branch', '');
        $all = $this->getJson('/api/v1/kiosk/dashboard')->assertOk()->json('data');
        $this->assertNull($all['branch']);
        $this->assertEquals(6000, $all['today']['sales']);
    }

    public function test_upcoming_lists_the_rest_of_todays_appointments(): void
    {
        $this->travelTo(now()->setTime(11, 0));
        $service = Service::factory()->create(['name' => 'Spa Pedicure']);
        $customer = Customer::factory()->create(['name' => 'Hira']);
        $make = fn (string $time, string $status) => Booking::factory()->create([
            'branch_id' => $this->defaultBranch->id,
            'customer_id' => $customer->id,
            'service_id' => $service->id,
            'scheduled_at' => now()->setTimeFromTimeString($time),
            'status' => $status,
        ]);
        $make('09:00', 'completed');
        $make('15:00', 'approved');
        $make('16:30', 'pending');
        $make('17:00', 'cancelled');

        $this->actingAsBranchAdmin();
        $data = $this->getJson('/api/v1/kiosk/dashboard')->assertOk()->json('data');

        $this->assertSame(4, $data['appointments']['total']);
        $this->assertSame(1, $data['appointments']['completed']);
        $this->assertSame(['approved', 'pending'], array_column($data['upcoming'], 'status'));
        $this->assertSame('Hira', $data['upcoming'][0]['customer']);
        $this->assertSame('Spa Pedicure', $data['upcoming'][0]['service']);
    }

    /**
     * Rings bills up through the real checkout, signed in as a branch's POS
     * login. Returns the invoice uuids.
     *
     * @param  list<array<string, mixed>>  $bills
     * @return list<string>
     */
    private function ringUp(User $till, array $bills): array
    {
        Sanctum::actingAs($till, ['*']);

        return array_map(
            fn (array $bill) => $this->postJson('/api/v1/pos/checkout', $this->posSale($bill))->assertStatus(201)->json('data.invoice.uuid'),
            $bills,
        );
    }
}
