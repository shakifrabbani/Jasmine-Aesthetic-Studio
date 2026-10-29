<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Branch;
use App\Models\Coupon;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\Service;
use App\Models\Staff;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PosTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_use_the_pos(): void
    {
        $this->postJson('/api/v1/pos/checkout', [])->assertStatus(401);
        $this->getJson('/api/v1/pos/summary')->assertStatus(401);
    }

    public function test_the_old_unauthenticated_kiosk_checkout_is_gone(): void
    {
        $service = Service::factory()->create();

        $this->postJson('/api/v1/public/appointments/checkout', [
            'name' => 'Walk-in', 'phone' => '0000000000', 'scheduled_at' => now()->addHour()->toIso8601String(),
            'service_uuids' => [$service->uuid],
        ])->assertStatus(404);

        $this->assertSame(0, Invoice::query()->count());
    }

    public function test_session_describes_the_signed_in_branch(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);

        $this->getJson('/api/v1/pos/session')
            ->assertOk()
            ->assertJsonPath('data.branch.uuid', $this->defaultBranch->uuid)
            ->assertJsonPath('data.is_locked_to_branch', true)
            ->assertJsonPath('data.user.role', 'branch_admin');
    }

    public function test_branch_admin_checkout_issues_a_paid_invoice_under_their_branch(): void
    {
        $admin = $this->actingAsBranchAdmin($this->defaultBranch);
        $manicure = Service::factory()->create(['name' => 'Gel Manicure', 'price' => 2500, 'discount_price' => null]);
        $pedicure = Service::factory()->create(['name' => 'Spa Pedicure', 'price' => 3000, 'discount_price' => null]);

        $response = $this->postJson('/api/v1/pos/checkout', $this->posSale([
            'name' => 'Hira', 'phone' => '+92 300 1234567',
            'service_uuids' => [$manicure->uuid, $pedicure->uuid],
            'payment_method' => 'card',
        ]));

        $year = now()->year;
        $response->assertStatus(201)
            ->assertJsonPath('data.invoice.invoice_number', "MAIN-{$year}-00001")
            ->assertJsonPath('data.invoice.total', 5500)
            ->assertJsonPath('data.invoice.served_by.name', 'Sana (stylist)')
            ->assertJsonPath('data.invoice.customer.name', 'Hira')
            ->assertJsonPath('data.invoice.payment_status', 'paid')
            ->assertJsonPath('data.invoice.source', 'kiosk')
            ->assertJsonPath('data.invoice.branch.uuid', $this->defaultBranch->uuid);

        $invoice = Invoice::query()->firstOrFail();
        $this->assertSame($admin->id, $invoice->created_by);
        $this->assertSame(2, Booking::query()->where('branch_id', $this->defaultBranch->id)->where('status', 'completed')->count());
        $this->assertSame($this->defaultBranch->id, Payment::query()->firstOrFail()->branch_id);
    }

    public function test_the_same_service_can_be_on_a_bill_several_times_each_time_its_own_appointment(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $gel = Service::factory()->create(['name' => 'Gel Manicure', 'price' => 2000, 'discount_price' => null]);
        $art = Service::factory()->create(['name' => 'Nail Art', 'price' => 500, 'discount_price' => null]);

        // Three gel manicures (three people, or three sets) and one nail art.
        $response = $this->postJson('/api/v1/pos/checkout', $this->posSale([
            'service_uuids' => [$gel->uuid, $gel->uuid, $gel->uuid, $art->uuid],
        ]))->assertStatus(201)
            ->assertJsonPath('data.invoice.subtotal', 6500)
            ->assertJsonPath('data.invoice.total', 6500)
            ->assertJsonPath('data.invoice.payment_status', 'paid');

        $this->assertCount(4, $response->json('data.invoice.items'));
        $this->assertSame(3, Booking::query()->where('service_id', $gel->id)->where('status', 'completed')->count());
        $this->assertSame(1, Booking::query()->where('service_id', $art->id)->where('status', 'completed')->count());
        $this->assertSame(6500.0, (float) Booking::query()->sum('price'), 'each unit is its own booking, so revenue and staff reports count every one');
    }

    public function test_a_coupon_discounts_every_unit_of_a_repeated_service(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $gel = Service::factory()->create(['price' => 2000, 'discount_price' => null]);
        Coupon::factory()->create(['code' => 'HALF', 'discount_type' => 'percentage', 'discount_value' => 50, 'min_amount' => null, 'max_discount' => null]);

        $this->postJson('/api/v1/pos/checkout', $this->posSale([
            'service_uuids' => [$gel->uuid, $gel->uuid],
            'coupon_code' => 'HALF',
        ]))->assertStatus(201)
            ->assertJsonPath('data.invoice.subtotal', 4000)
            ->assertJsonPath('data.invoice.discount_amount', 2000)
            ->assertJsonPath('data.invoice.total', 2000);

        $this->assertSame([1000.0, 1000.0], Booking::query()->orderBy('id')->pluck('price')->map(fn ($p) => (float) $p)->all());
    }

    public function test_one_bill_cannot_carry_an_absurd_number_of_services(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $gel = Service::factory()->create(['price' => 100, 'discount_price' => null]);

        $this->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => array_fill(0, 101, $gel->uuid)]))
            ->assertStatus(422)->assertJsonValidationErrors('service_uuids');
        $this->assertSame(0, Invoice::query()->count());
    }

    public function test_a_bill_discount_is_spread_across_the_service_bookings(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $a = Service::factory()->create(['price' => 2000, 'discount_price' => null]);
        $b = Service::factory()->create(['price' => 6000, 'discount_price' => null]);

        // The anniversary "flat 50% off" sale — a coupon the admin made for it.
        Coupon::factory()->create(['code' => 'ANNIV50', 'discount_type' => 'percentage', 'discount_value' => 50, 'min_amount' => null, 'max_discount' => null]);
        $this->postJson('/api/v1/pos/checkout', $this->posSale([
            'service_uuids' => [$a->uuid, $b->uuid],
            'coupon_code' => 'ANNIV50',
        ]))->assertStatus(201)
            ->assertJsonPath('data.invoice.subtotal', 8000)
            ->assertJsonPath('data.invoice.discount_amount', 4000)
            ->assertJsonPath('data.invoice.total', 4000)
            ->assertJsonPath('data.invoice.customer.name', 'Test Client');

        $prices = Booking::query()->orderBy('id')->pluck('price')->map(fn ($p) => (float) $p)->all();
        $this->assertSame([1000.0, 3000.0], $prices);
    }

    public function test_a_bill_cannot_be_discounted_to_zero(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $service = Service::factory()->create(['price' => 2000, 'discount_price' => null]);
        Coupon::factory()->create(['code' => 'ALLFREE', 'discount_type' => 'percentage', 'discount_value' => 100, 'min_amount' => null, 'max_discount' => null]);

        $this->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => [$service->uuid], 'coupon_code' => 'ALLFREE']))
            ->assertStatus(422)
            ->assertJsonValidationErrors('coupon_code');
    }

    public function test_the_till_cannot_type_in_a_discount_only_a_coupon_discounts_a_bill(): void
    {
        $this->actingAsPosUser();
        $service = Service::factory()->create(['price' => 2000, 'discount_price' => null]);
        $staff = Staff::factory()->create(['branch_id' => $this->defaultBranch->id]);
        $booking = Booking::factory()->create(['staff_id' => $staff->id, 'price' => 4000, 'status' => 'approved']);

        foreach ([['discount_percent' => 10], ['discount_amount' => 100], ['discount_amount' => 0]] as $typed) {
            $field = array_key_first($typed);
            $this->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => [$service->uuid], ...$typed]))
                ->assertStatus(422)->assertJsonValidationErrors([$field => 'Discounts are given only with a coupon']);
            $this->postJson("/api/v1/pos/appointments/{$booking->uuid}/checkout", $typed)
                ->assertStatus(422)->assertJsonValidationErrors($field);
        }
        $this->assertSame(0, Invoice::query()->count());
        // An empty field (an older till's blank input) is no discount, not an error.
        $this->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => [$service->uuid], 'discount_amount' => '', 'discount_percent' => null]))
            ->assertCreated()->assertJsonPath('data.invoice.discount_amount', 0);
    }

    public function test_a_staff_members_schedule_never_blocks_a_sale(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        // No working hours at all — a booking request for them would be refused.
        $staff = Staff::factory()->create(['branch_id' => $this->defaultBranch->id]);
        $service = Service::factory()->create();

        $this->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => [$service->uuid], 'staff_uuid' => $staff->uuid]))
            ->assertStatus(201);

        $this->assertSame($staff->id, Booking::query()->firstOrFail()->staff_id);
    }

    public function test_another_branchs_staff_cannot_be_credited_with_a_sale(): void
    {
        $other = Branch::factory()->create();
        $theirStaff = Staff::factory()->create(['branch_id' => $other->id]);
        $service = Service::factory()->create();

        $this->actingAsBranchAdmin($this->defaultBranch);

        $this->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => [$service->uuid], 'staff_uuid' => $theirStaff->uuid]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('staff_uuid');

        $this->assertSame(0, Invoice::query()->count());
        $this->assertSame(0, Booking::query()->count());
    }

    public function test_super_admin_must_pick_a_branch_to_use_the_pos(): void
    {
        $other = Branch::factory()->create(['code' => 'DHA']);
        $service = Service::factory()->create();
        $this->actingAsSuperAdmin();

        $this->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => [$service->uuid]]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('branch_uuid');

        $this->withHeader('X-Branch', $other->uuid)
            ->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => [$service->uuid]], $other))
            ->assertStatus(201)
            ->assertJsonPath('data.invoice.invoice_number', 'DHA-'.now()->year.'-00001');
    }

    public function test_till_can_book_a_phone_customer_and_it_is_confirmed_at_the_branch(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $service = Service::factory()->create(['duration_minutes' => 60]);

        $this->postJson('/api/v1/pos/appointments', [
            'name' => 'Zara Malik',
            'phone' => '+92 333 1112223',
            'service_uuids' => [$service->uuid],
            'scheduled_at' => now()->addDay()->setTime(14, 0)->toDateTimeString(),
        ])->assertStatus(201)
            ->assertJsonPath('data.0.status', 'approved')
            ->assertJsonPath('data.0.branch.uuid', $this->defaultBranch->uuid)
            ->assertJsonPath('data.0.customer.name', 'Zara Malik');
    }

    public function test_an_appointment_can_be_checked_out_once_with_a_coupon(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $staff = Staff::factory()->create(['branch_id' => $this->defaultBranch->id]);
        $booking = Booking::factory()->create(['staff_id' => $staff->id, 'price' => 4000, 'status' => 'approved']);

        Coupon::factory()->create(['code' => 'LESS500', 'discount_type' => 'fixed', 'discount_value' => 500, 'min_amount' => null, 'max_discount' => null]);
        $this->postJson("/api/v1/pos/appointments/{$booking->uuid}/checkout", [
            'coupon_code' => 'LESS500',
            'payment_method' => 'card',
        ])->assertStatus(201)
            ->assertJsonPath('data.appointment.status', 'completed')
            ->assertJsonPath('data.invoice.subtotal', 4000)
            ->assertJsonPath('data.invoice.total', 3500)
            ->assertJsonPath('data.invoice.payment_status', 'paid')
            ->assertJsonPath('data.invoice.booking.uuid', $booking->uuid)
            // Booked with this stylist and nobody else chosen: they served.
            ->assertJsonPath('data.invoice.served_by.name', $staff->name);

        $this->assertEquals(3500, (float) $booking->fresh()->price);

        $this->postJson("/api/v1/pos/appointments/{$booking->uuid}/checkout", [])
            ->assertStatus(422)
            ->assertJsonValidationErrors('appointment');
    }

    public function test_a_cancelled_appointment_cannot_be_checked_out(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $booking = Booking::factory()->create(['status' => 'cancelled']);

        $this->postJson("/api/v1/pos/appointments/{$booking->uuid}/checkout", [])
            ->assertStatus(422)
            ->assertJsonValidationErrors('appointment');
    }

    public function test_another_branchs_appointment_cannot_be_checked_out(): void
    {
        $other = Branch::factory()->create();
        $theirStaff = Staff::factory()->create(['branch_id' => $other->id]);
        $booking = Booking::factory()->create(['staff_id' => $theirStaff->id]);

        $this->actingAsBranchAdmin($this->defaultBranch);

        $this->postJson("/api/v1/pos/appointments/{$booking->uuid}/checkout", [])->assertStatus(404);
    }

    public function test_team_lists_only_the_branch_staff_with_attendance(): void
    {
        $other = Branch::factory()->create();
        $mine = Staff::factory()->create(['branch_id' => $this->defaultBranch->id, 'name' => 'Hira']);
        Staff::factory()->create(['branch_id' => $other->id]);
        $mine->attendances()->create(['date' => now()->toDateString(), 'status' => 'present', 'check_in' => '11:05']);

        $this->actingAsBranchAdmin($this->defaultBranch);

        $team = $this->getJson('/api/v1/pos/team')->assertOk()->json('data');

        $this->assertCount(1, $team);
        $this->assertSame('Hira', $team[0]['name']);
        $this->assertSame('present', $team[0]['attendance']['status']);
        $this->assertSame('11:05', $team[0]['attendance']['check_in']);
    }

    public function test_summary_only_counts_the_tills_own_branch(): void
    {
        $other = Branch::factory()->create();
        $service = Service::factory()->create(['price' => 1500, 'discount_price' => null]);

        $this->actingAsSuperAdmin();
        $this->withHeader('X-Branch', $other->uuid)
            ->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => [$service->uuid], 'payment_method' => 'cash'], $other))
            ->assertStatus(201);

        $this->actingAsBranchAdmin($this->defaultBranch);
        $this->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => [$service->uuid, $service->uuid], 'payment_method' => 'card']))
            ->assertStatus(201);

        $summary = $this->getJson('/api/v1/pos/summary')->assertOk()->json('data');

        $this->assertEquals(3000, $summary['sales_total']);
        $this->assertSame(1, $summary['invoice_count']);
        $this->assertEquals(3000, collect($summary['by_method'])->firstWhere('method', 'card')['amount']);
        $this->assertEquals(0, collect($summary['by_method'])->firstWhere('method', 'cash')['amount']);
        $this->assertSame(2, $summary['appointments']['completed']);
        $this->assertCount(1, $summary['recent_sales']);
    }
}
