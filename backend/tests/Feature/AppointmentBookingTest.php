<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Events\BookingCancelled;
use App\Events\BookingConfirmed;
use App\Events\BookingRescheduled;
use App\Models\Customer;
use App\Models\Service;
use App\Models\Staff;
use App\Models\StaffLeave;
use App\Models\StaffWorkingHour;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Event;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AppointmentBookingTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    /** Monday 09:00–17:00 with a 12:00–13:00 break — every test anchors on this. */
    private function bookableStaff(): Staff
    {
        $staff = Staff::factory()->create();
        StaffWorkingHour::query()->create([
            'staff_id' => $staff->id,
            'day_of_week' => 1,
            'start_time' => '09:00:00',
            'end_time' => '17:00:00',
            'break_start' => '12:00:00',
            'break_end' => '13:00:00',
            'is_available' => true,
        ]);

        return $staff;
    }

    private function nextMonday(): Carbon
    {
        return Carbon::parse('next monday');
    }

    public function test_guest_cannot_book_an_appointment(): void
    {
        $this->postJson('/api/v1/appointments', [])->assertStatus(401);
    }

    public function test_admin_can_book_an_appointment_and_end_time_is_calculated_from_service_duration(): void
    {
        $this->actingAsAdmin();
        $staff = $this->bookableStaff();
        $service = Service::factory()->create(['duration_minutes' => 45]);
        $customer = Customer::factory()->create();
        $when = $this->nextMonday()->setTime(10, 0);

        $response = $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid,
            'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid,
            'scheduled_at' => $when->toDateTimeString(),
        ]);

        $response->assertStatus(201)->assertJsonPath('data.status', 'pending');
        $this->assertDatabaseHas('bookings', [
            'reference' => $response->json('data.reference'),
            'ends_at' => $when->copy()->addMinutes(45)->toDateTimeString(),
        ]);
    }

    public function test_booking_a_service_that_is_not_published_is_rejected(): void
    {
        $this->actingAsAdmin();
        $staff = $this->bookableStaff();
        $service = Service::factory()->create(['status' => 'draft']);
        $customer = Customer::factory()->create();

        $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid,
            'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid,
            'scheduled_at' => $this->nextMonday()->setTime(10, 0)->toDateTimeString(),
        ])->assertStatus(422)->assertJsonValidationErrors(['scheduled_at']);
    }

    public function test_double_booking_the_same_staff_member_is_rejected(): void
    {
        $this->actingAsAdmin();
        $staff = $this->bookableStaff();
        $service = Service::factory()->create(['duration_minutes' => 60]);
        $customer = Customer::factory()->create();
        $when = $this->nextMonday()->setTime(10, 0);

        $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $when->toDateTimeString(),
        ])->assertStatus(201);

        // Starts 30 minutes into the first booking — overlaps.
        $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $when->copy()->addMinutes(30)->toDateTimeString(),
        ])->assertStatus(422)->assertJsonValidationErrors(['scheduled_at']);
    }

    public function test_back_to_back_bookings_with_no_overlap_are_both_allowed(): void
    {
        $this->actingAsAdmin();
        $staff = $this->bookableStaff();
        $service = Service::factory()->create(['duration_minutes' => 60]);
        $customer = Customer::factory()->create();
        $when = $this->nextMonday()->setTime(9, 0);

        $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $when->toDateTimeString(),
        ])->assertStatus(201);

        // Starts exactly when the first one ends.
        $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $when->copy()->addMinutes(60)->toDateTimeString(),
        ])->assertStatus(201);
    }

    public function test_booking_outside_working_hours_is_rejected(): void
    {
        $this->actingAsAdmin();
        $staff = $this->bookableStaff();
        $service = Service::factory()->create();
        $customer = Customer::factory()->create();

        $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $this->nextMonday()->setTime(7, 0)->toDateTimeString(),
        ])->assertStatus(422)->assertJsonValidationErrors(['scheduled_at']);
    }

    public function test_booking_on_an_unscheduled_day_is_rejected(): void
    {
        $this->actingAsAdmin();
        $staff = $this->bookableStaff(); // only works Mondays
        $service = Service::factory()->create();
        $customer = Customer::factory()->create();
        $tuesday = $this->nextMonday()->addDay()->setTime(10, 0);

        $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $tuesday->toDateTimeString(),
        ])->assertStatus(422)->assertJsonValidationErrors(['scheduled_at']);
    }

    public function test_booking_over_a_break_is_rejected(): void
    {
        $this->actingAsAdmin();
        $staff = $this->bookableStaff();
        $service = Service::factory()->create(['duration_minutes' => 60]);
        $customer = Customer::factory()->create();

        $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $this->nextMonday()->setTime(12, 30)->toDateTimeString(),
        ])->assertStatus(422)->assertJsonValidationErrors(['scheduled_at']);
    }

    public function test_booking_a_staff_member_on_approved_leave_is_rejected(): void
    {
        $this->actingAsAdmin();
        $staff = $this->bookableStaff();
        $service = Service::factory()->create();
        $customer = Customer::factory()->create();
        $monday = $this->nextMonday();

        StaffLeave::query()->create([
            'staff_id' => $staff->id,
            'uuid' => (string) \Illuminate\Support\Str::uuid(),
            'leave_type' => 'annual',
            'start_date' => $monday->toDateString(),
            'end_date' => $monday->toDateString(),
            'status' => 'approved',
        ]);

        $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $monday->setTime(10, 0)->toDateTimeString(),
        ])->assertStatus(422)->assertJsonValidationErrors(['scheduled_at']);
    }

    public function test_booking_with_no_staff_assigned_skips_staff_specific_checks(): void
    {
        $this->actingAsAdmin();
        $service = Service::factory()->create();
        $customer = Customer::factory()->create();

        $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => null, 'scheduled_at' => $this->nextMonday()->setTime(3, 0)->toDateTimeString(),
        ])->assertStatus(201);
    }

    public function test_available_slots_excludes_bookings_and_breaks(): void
    {
        $this->actingAsAdmin();
        $staff = $this->bookableStaff();
        $service = Service::factory()->create(['duration_minutes' => 60]);
        $customer = Customer::factory()->create();
        $when = $this->nextMonday()->setTime(10, 0);

        $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $when->toDateTimeString(),
        ])->assertStatus(201);

        $response = $this->getJson(
            '/api/v1/appointments/available-slots?staff_uuid='.$staff->uuid.
            '&service_uuid='.$service->uuid.'&date='.$when->toDateString(),
        )->assertStatus(200);

        $starts = collect($response->json('data'))->pluck('start');
        $this->assertNotContains('10:00', $starts);
        $this->assertNotContains('12:30', $starts);
        $this->assertContains('09:00', $starts);
    }

    public function test_reschedule_moves_the_appointment_when_the_new_slot_is_free(): void
    {
        Event::fake([BookingRescheduled::class]);
        $this->actingAsAdmin();
        $staff = $this->bookableStaff();
        $service = Service::factory()->create(['duration_minutes' => 60]);
        $customer = Customer::factory()->create();
        $when = $this->nextMonday()->setTime(9, 0);

        $created = $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $when->toDateTimeString(),
        ])->assertStatus(201);
        $uuid = $created->json('data.uuid');

        // 9:00 + 5h = 14:00, well clear of the 12:00–13:00 break.
        $newTime = $when->copy()->addHours(5);
        $response = $this->postJson("/api/v1/appointments/{$uuid}/reschedule", ['scheduled_at' => $newTime->toDateTimeString()])
            ->assertStatus(200);

        $this->assertTrue(Carbon::parse($response->json('data.scheduled_at'))->eq($newTime));
        Event::assertDispatched(BookingRescheduled::class);
    }

    public function test_reschedule_into_a_conflicting_slot_is_rejected(): void
    {
        $this->actingAsAdmin();
        $staff = $this->bookableStaff();
        $service = Service::factory()->create(['duration_minutes' => 60]);
        $customer = Customer::factory()->create();
        $monday = $this->nextMonday();

        $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $monday->copy()->setTime(9, 0)->toDateTimeString(),
        ])->assertStatus(201);

        $second = $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $monday->copy()->setTime(14, 0)->toDateTimeString(),
        ])->assertStatus(201);

        $this->postJson("/api/v1/appointments/{$second->json('data.uuid')}/reschedule", [
            'scheduled_at' => $monday->copy()->setTime(9, 15)->toDateTimeString(),
        ])->assertStatus(422)->assertJsonValidationErrors(['scheduled_at']);
    }

    public function test_approving_dispatches_the_confirmed_event(): void
    {
        Event::fake([BookingConfirmed::class]);
        $this->actingAsAdmin();
        $staff = $this->bookableStaff();
        $service = Service::factory()->create();
        $customer = Customer::factory()->create();

        $created = $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $this->nextMonday()->setTime(10, 0)->toDateTimeString(),
        ]);

        $this->postJson("/api/v1/appointments/{$created->json('data.uuid')}/approve")->assertStatus(200);

        Event::assertDispatched(BookingConfirmed::class);
    }

    public function test_cancelling_dispatches_the_cancelled_event(): void
    {
        Event::fake([BookingCancelled::class]);
        $this->actingAsAdmin();
        $staff = $this->bookableStaff();
        $service = Service::factory()->create();
        $customer = Customer::factory()->create();

        $created = $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $this->nextMonday()->setTime(10, 0)->toDateTimeString(),
        ]);

        $this->postJson("/api/v1/appointments/{$created->json('data.uuid')}/cancel", ['reason' => 'Customer request'])
            ->assertStatus(200)->assertJsonPath('data.status', 'cancelled');

        Event::assertDispatched(BookingCancelled::class);
    }

    public function test_admin_can_mark_an_appointment_as_no_show(): void
    {
        $this->actingAsAdmin();
        $staff = $this->bookableStaff();
        $service = Service::factory()->create();
        $customer = Customer::factory()->create();

        $created = $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $this->nextMonday()->setTime(10, 0)->toDateTimeString(),
        ]);

        $this->postJson("/api/v1/appointments/{$created->json('data.uuid')}/no-show")
            ->assertStatus(200)->assertJsonPath('data.status', 'no_show');
    }

    public function test_a_no_show_appointment_no_longer_blocks_that_slot(): void
    {
        $this->actingAsAdmin();
        $staff = $this->bookableStaff();
        $service = Service::factory()->create(['duration_minutes' => 60]);
        $customer = Customer::factory()->create();
        $when = $this->nextMonday()->setTime(10, 0);

        $created = $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $when->toDateTimeString(),
        ]);
        $this->postJson("/api/v1/appointments/{$created->json('data.uuid')}/no-show")->assertStatus(200);

        // Same slot, different customer — should now be free.
        $this->postJson('/api/v1/appointments', [
            'customer_uuid' => Customer::factory()->create()->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $when->toDateTimeString(),
        ])->assertStatus(201);
    }

    public function test_admin_can_soft_delete_an_appointment(): void
    {
        $this->actingAsAdmin();
        $staff = $this->bookableStaff();
        $service = Service::factory()->create();
        $customer = Customer::factory()->create();

        $created = $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customer->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $this->nextMonday()->setTime(10, 0)->toDateTimeString(),
        ]);
        $uuid = $created->json('data.uuid');

        $this->deleteJson("/api/v1/appointments/{$uuid}")->assertStatus(200);
        $this->assertSoftDeleted('bookings', ['uuid' => $uuid]);
    }

    public function test_customer_appointment_history_only_returns_their_own_bookings(): void
    {
        $this->actingAsAdmin();
        $staff = $this->bookableStaff();
        $service = Service::factory()->create();
        $customerA = Customer::factory()->create();
        $customerB = Customer::factory()->create();

        $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customerA->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $this->nextMonday()->setTime(10, 0)->toDateTimeString(),
        ])->assertStatus(201);
        $this->postJson('/api/v1/appointments', [
            'customer_uuid' => $customerB->uuid, 'service_uuid' => $service->uuid,
            'staff_uuid' => $staff->uuid, 'scheduled_at' => $this->nextMonday()->setTime(14, 0)->toDateTimeString(),
        ])->assertStatus(201);

        $response = $this->getJson("/api/v1/customers/{$customerA->uuid}/appointments")->assertStatus(200);

        // forCustomer() doesn't eager-load `customer` (the caller already
        // knows it from the URL) — assert on the count and the one detail
        // that does differ between the two seeded bookings instead.
        $this->assertCount(1, $response->json('data'));
        $this->assertEquals('10:00:00', Carbon::parse($response->json('data.0.scheduled_at'))->format('H:i:s'));
    }
}
