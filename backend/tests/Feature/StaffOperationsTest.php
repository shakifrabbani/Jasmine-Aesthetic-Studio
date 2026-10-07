<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Service;
use App\Models\Staff;
use App\Models\StaffLeave;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StaffOperationsTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    public function test_guest_cannot_sync_staff_services(): void
    {
        $staff = Staff::factory()->create();

        $this->putJson("/api/v1/staff/{$staff->uuid}/services", ['service_uuids' => []])
            ->assertStatus(401);
    }

    public function test_admin_can_assign_qualified_services_to_staff(): void
    {
        $this->actingAsAdmin();
        $staff = Staff::factory()->create();
        $haircut = Service::factory()->create(['name' => 'Haircut']);
        $facial = Service::factory()->create(['name' => 'Facial']);

        $response = $this->putJson("/api/v1/staff/{$staff->uuid}/services", [
            'service_uuids' => [$haircut->uuid, $facial->uuid],
        ]);

        $response->assertStatus(200);
        $this->assertDatabaseHas('staff_service', ['staff_id' => $staff->id, 'service_id' => $haircut->id]);
        $this->assertDatabaseHas('staff_service', ['staff_id' => $staff->id, 'service_id' => $facial->id]);
        $this->assertCount(2, $staff->fresh()->services);
    }

    public function test_syncing_services_replaces_the_previous_list_rather_than_appending(): void
    {
        $this->actingAsAdmin();
        $staff = Staff::factory()->create();
        $first = Service::factory()->create();
        $second = Service::factory()->create();

        $this->putJson("/api/v1/staff/{$staff->uuid}/services", ['service_uuids' => [$first->uuid]])->assertStatus(200);
        $this->putJson("/api/v1/staff/{$staff->uuid}/services", ['service_uuids' => [$second->uuid]])->assertStatus(200);

        $ids = $staff->fresh()->services->pluck('id')->all();
        $this->assertEquals([$second->id], $ids);
    }

    public function test_admin_can_set_and_retrieve_weekly_working_hours(): void
    {
        $this->actingAsAdmin();
        $staff = Staff::factory()->create();

        $this->putJson("/api/v1/staff/{$staff->uuid}/working-hours", [
            'hours' => [
                ['day_of_week' => 1, 'start_time' => '09:00', 'end_time' => '17:00', 'break_start' => '12:00', 'break_end' => '13:00', 'is_available' => true],
                ['day_of_week' => 0, 'start_time' => '09:00', 'end_time' => '17:00', 'is_available' => false],
            ],
        ])->assertStatus(200)->assertJsonCount(2, 'data');

        $this->getJson("/api/v1/staff/{$staff->uuid}/working-hours")
            ->assertStatus(200)
            ->assertJsonCount(2, 'data');
    }

    public function test_working_hours_end_time_must_be_after_start_time(): void
    {
        $this->actingAsAdmin();
        $staff = Staff::factory()->create();

        $this->putJson("/api/v1/staff/{$staff->uuid}/working-hours", [
            'hours' => [
                ['day_of_week' => 1, 'start_time' => '17:00', 'end_time' => '09:00', 'is_available' => true],
            ],
        ])->assertStatus(422)->assertJsonValidationErrors(['hours.0.end_time']);
    }

    public function test_working_hours_break_must_fall_within_the_working_window(): void
    {
        $this->actingAsAdmin();
        $staff = Staff::factory()->create();

        $this->putJson("/api/v1/staff/{$staff->uuid}/working-hours", [
            'hours' => [
                ['day_of_week' => 1, 'start_time' => '09:00', 'end_time' => '17:00', 'break_start' => '08:00', 'break_end' => '08:30', 'is_available' => true],
            ],
        ])->assertStatus(422)->assertJsonValidationErrors(['hours.0.break_start']);
    }

    public function test_replacing_working_hours_drops_days_not_included_in_the_new_payload(): void
    {
        $this->actingAsAdmin();
        $staff = Staff::factory()->create();

        $this->putJson("/api/v1/staff/{$staff->uuid}/working-hours", [
            'hours' => [
                ['day_of_week' => 1, 'start_time' => '09:00', 'end_time' => '17:00', 'is_available' => true],
                ['day_of_week' => 2, 'start_time' => '09:00', 'end_time' => '17:00', 'is_available' => true],
            ],
        ])->assertStatus(200);

        $this->putJson("/api/v1/staff/{$staff->uuid}/working-hours", [
            'hours' => [
                ['day_of_week' => 1, 'start_time' => '10:00', 'end_time' => '18:00', 'is_available' => true],
            ],
        ])->assertStatus(200)->assertJsonCount(1, 'data');

        $this->assertDatabaseCount('staff_working_hours', 1);
    }

    public function test_admin_can_request_approve_and_the_staff_member_flips_to_on_leave(): void
    {
        $this->actingAsAdmin();
        $staff = Staff::factory()->create(['status' => 'active']);
        $today = Carbon::today()->toDateString();

        $response = $this->postJson("/api/v1/staff/{$staff->uuid}/leaves", [
            'leave_type' => 'sick',
            'start_date' => $today,
            'end_date' => $today,
        ]);
        $response->assertStatus(201);
        $leaveUuid = $response->json('data.uuid');

        $this->patchJson("/api/v1/leaves/{$leaveUuid}/status", ['status' => 'approved'])->assertStatus(200);

        $this->assertEquals('on_leave', $staff->fresh()->status->value);
    }

    public function test_cancelling_an_approved_leave_covering_today_reverts_staff_to_active(): void
    {
        $this->actingAsAdmin();
        $staff = Staff::factory()->create(['status' => 'active']);
        $today = Carbon::today()->toDateString();

        $leave = StaffLeave::query()->create([
            'staff_id' => $staff->id,
            'uuid' => (string) \Illuminate\Support\Str::uuid(),
            'leave_type' => 'sick',
            'start_date' => $today,
            'end_date' => $today,
            'status' => 'approved',
        ]);
        $staff->update(['status' => 'on_leave']);

        $this->postJson("/api/v1/leaves/{$leave->uuid}/cancel")
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'cancelled');

        $this->assertEquals('active', $staff->fresh()->status->value);
    }

    public function test_a_pending_leave_can_be_cancelled_without_touching_staff_status(): void
    {
        $this->actingAsAdmin();
        $staff = Staff::factory()->create(['status' => 'active']);

        $response = $this->postJson("/api/v1/staff/{$staff->uuid}/leaves", [
            'leave_type' => 'annual',
            'start_date' => Carbon::tomorrow()->toDateString(),
            'end_date' => Carbon::tomorrow()->addDays(2)->toDateString(),
        ]);
        $leaveUuid = $response->json('data.uuid');

        $this->postJson("/api/v1/leaves/{$leaveUuid}/cancel")
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'cancelled');

        $this->assertEquals('active', $staff->fresh()->status->value);
    }
}
