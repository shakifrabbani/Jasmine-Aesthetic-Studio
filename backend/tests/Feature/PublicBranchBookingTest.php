<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Branch;
use App\Models\Service;
use App\Models\Staff;
use App\Models\StaffWorkingHour;
use App\Models\WebsiteSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/** The website's guest booking flow, now that every booking is for a branch. */
class PublicBranchBookingTest extends TestCase
{
    use RefreshDatabase;

    private const array OPEN_EVERY_DAY = [
        'monday' => ['open' => '10:00', 'close' => '20:00', 'closed' => false],
        'tuesday' => ['open' => '10:00', 'close' => '20:00', 'closed' => false],
        'wednesday' => ['open' => '10:00', 'close' => '20:00', 'closed' => false],
        'thursday' => ['open' => '10:00', 'close' => '20:00', 'closed' => false],
        'friday' => ['open' => '10:00', 'close' => '20:00', 'closed' => false],
        'saturday' => ['open' => '10:00', 'close' => '20:00', 'closed' => false],
        'sunday' => ['open' => '10:00', 'close' => '20:00', 'closed' => false],
    ];

    protected function setUp(): void
    {
        parent::setUp();

        WebsiteSetting::query()->create(['salon_name' => 'Trending Nail Bar', 'business_hours' => self::OPEN_EVERY_DAY]);
    }

    private function nextMonday(int $hour = 12): Carbon
    {
        return Carbon::parse('next monday')->setTime($hour, 0);
    }

    private function staffAt(Branch $branch): Staff
    {
        $staff = Staff::factory()->create(['branch_id' => $branch->id]);
        StaffWorkingHour::query()->create([
            'staff_id' => $staff->id, 'day_of_week' => 1, 'start_time' => '10:00:00', 'end_time' => '20:00:00', 'is_available' => true,
        ]);

        return $staff;
    }

    private function payload(array $overrides = []): array
    {
        return [
            'name' => 'Maham', 'phone' => '+92 321 7654321',
            'scheduled_at' => $this->nextMonday()->toDateTimeString(),
            'service_uuids' => [Service::factory()->create()->uuid],
            ...$overrides,
        ];
    }

    public function test_public_branches_lists_only_active_branches_with_effective_hours(): void
    {
        Branch::factory()->inactive()->create(['name' => 'Closed Branch']);
        Branch::factory()->create(['name' => 'Own Hours Branch', 'business_hours' => ['monday' => ['open' => '12:00', 'close' => '22:00']]]);

        $rows = collect($this->getJson('/api/v1/public/branches')->assertOk()->json('data'))->keyBy('name');

        $this->assertFalse($rows->has('Closed Branch'));
        $this->assertSame('10:00', $rows['Main Branch']['business_hours']['monday']['open']);
        $this->assertSame('12:00', $rows['Own Hours Branch']['business_hours']['monday']['open']);
        $this->assertArrayNotHasKey('receipt_footer', $rows['Main Branch']);
    }

    public function test_public_staff_can_be_filtered_to_one_branch(): void
    {
        $other = Branch::factory()->create();
        $this->staffAt($this->defaultBranch);
        $theirs = $this->staffAt($other);

        $data = $this->getJson("/api/v1/public/staff?branch={$other->uuid}")->assertOk()->json('data');

        $this->assertSame([$theirs->uuid], array_column($data, 'uuid'));
    }

    public function test_with_a_single_branch_the_branch_is_implied(): void
    {
        $this->postJson('/api/v1/public/appointments', $this->payload())->assertStatus(201);

        $this->assertSame($this->defaultBranch->id, Booking::query()->firstOrFail()->branch_id);
    }

    public function test_with_several_branches_the_guest_must_choose_one(): void
    {
        $other = Branch::factory()->create();

        $this->postJson('/api/v1/public/appointments', $this->payload())
            ->assertStatus(422)
            ->assertJsonValidationErrors('branch_uuid');

        $this->postJson('/api/v1/public/appointments', $this->payload(['branch_uuid' => $other->uuid]))
            ->assertStatus(201);

        $this->assertSame($other->id, Booking::query()->firstOrFail()->branch_id);
    }

    public function test_an_inactive_branch_does_not_take_bookings(): void
    {
        $closed = Branch::factory()->inactive()->create();

        $this->postJson('/api/v1/public/appointments', $this->payload(['branch_uuid' => $closed->uuid]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('branch_uuid');
    }

    public function test_the_chosen_stylist_must_work_at_the_chosen_branch(): void
    {
        $other = Branch::factory()->create();
        $theirs = $this->staffAt($other);

        $this->postJson('/api/v1/public/appointments', $this->payload([
            'branch_uuid' => $this->defaultBranch->uuid,
            'staff_uuid' => $theirs->uuid,
        ]))->assertStatus(422)->assertJsonValidationErrors('staff_uuid');

        $this->postJson('/api/v1/public/appointments', $this->payload([
            'branch_uuid' => $other->uuid,
            'staff_uuid' => $theirs->uuid,
        ]))->assertStatus(201);
    }

    public function test_a_branchs_own_opening_hours_apply(): void
    {
        $lateBranch = Branch::factory()->create([
            'business_hours' => [...self::OPEN_EVERY_DAY, 'monday' => ['open' => '14:00', 'close' => '22:00', 'closed' => false]],
        ]);

        // 12:00 is fine for the main branch (salon-wide hours)...
        $this->postJson('/api/v1/public/appointments', $this->payload(['branch_uuid' => $this->defaultBranch->uuid]))
            ->assertStatus(201);

        // ...but before the late branch opens.
        $this->postJson('/api/v1/public/appointments', $this->payload(['branch_uuid' => $lateBranch->uuid]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('scheduled_at');
    }

    public function test_availability_check_is_branch_aware(): void
    {
        $other = Branch::factory()->create();
        $theirs = $this->staffAt($other);
        $service = Service::factory()->create();

        $this->postJson('/api/v1/public/appointments/check-availability', [
            'branch_uuid' => $this->defaultBranch->uuid,
            'service_uuid' => $service->uuid,
            'staff_uuid' => $theirs->uuid,
            'scheduled_at' => $this->nextMonday()->toDateTimeString(),
        ])->assertStatus(422)->assertJsonValidationErrors('staff_uuid');

        $this->postJson('/api/v1/public/appointments/check-availability', [
            'branch_uuid' => $other->uuid,
            'service_uuid' => $service->uuid,
            'staff_uuid' => $theirs->uuid,
            'scheduled_at' => $this->nextMonday()->toDateTimeString(),
        ])->assertOk();
    }
}
