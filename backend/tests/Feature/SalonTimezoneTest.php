<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Service;
use App\Models\Staff;
use App\Models\StaffWorkingHour;
use App\Support\SalonTime;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Date;
use Tests\TestCase;

/**
 * The salon runs on Pakistan time while clients send times either as naive
 * local strings (website/admin) or UTC instants (POS). Both must land on the
 * same local wall time, be checked against local shift hours, and come back
 * out with the salon's offset.
 */
class SalonTimezoneTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config(['app.timezone' => 'Asia/Karachi']);
        date_default_timezone_set('Asia/Karachi');
        Date::setTestNow(Carbon::parse('2026-10-05 10:00:00'));
    }

    protected function tearDown(): void
    {
        Date::setTestNow();
        date_default_timezone_set('UTC');

        parent::tearDown();
    }

    public function test_naive_and_utc_inputs_resolve_to_the_same_local_wall_time(): void
    {
        $naive = SalonTime::parse('2026-10-06 14:00:00');
        $utc = SalonTime::parse('2026-10-06T09:00:00Z');

        $this->assertSame('2026-10-06 14:00:00', $naive->format('Y-m-d H:i:s'));
        $this->assertSame('2026-10-06 14:00:00', $utc->format('Y-m-d H:i:s'));
        $this->assertTrue($naive->eq($utc));
    }

    public function test_a_utc_instant_is_checked_against_local_shift_hours_and_stored_locally(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $staff = Staff::factory()->create(['branch_id' => $this->defaultBranch->id]);
        // Tuesday 11:00–21:00 local.
        StaffWorkingHour::query()->create([
            'staff_id' => $staff->id, 'day_of_week' => 2, 'start_time' => '11:00:00', 'end_time' => '21:00:00', 'is_available' => true,
        ]);
        $service = Service::factory()->create(['duration_minutes' => 60]);

        // 09:00 UTC = 14:00 in Lahore — inside the shift (it would be
        // "before opening" if compared on the UTC clock).
        $response = $this->postJson('/api/v1/pos/appointments', [
            'name' => 'Hania', 'phone' => '+92 300 9998887',
            'service_uuids' => [$service->uuid],
            'staff_uuid' => $staff->uuid,
            'scheduled_at' => '2026-10-06T09:00:00Z',
        ])->assertStatus(201);

        $this->assertSame('2026-10-06 14:00:00', Booking::query()->firstOrFail()->getRawOriginal('scheduled_at'));
        $this->assertSame('2026-10-06T14:00:00+05:00', $response->json('data.0.scheduled_at'));
    }

    public function test_date_only_fields_keep_their_calendar_day_in_responses(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);

        $response = $this->postJson('/api/v1/expenses', [
            'title' => 'Acetone', 'category' => 'products', 'amount' => 900, 'date' => '2026-10-05',
        ])->assertStatus(201);

        $this->assertStringStartsWith('2026-10-05', $response->json('data.date'));
    }
}
