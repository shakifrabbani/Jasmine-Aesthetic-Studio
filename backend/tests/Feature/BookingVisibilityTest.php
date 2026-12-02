<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Branch;
use App\Models\Customer;
use App\Models\Service;
use App\Models\WebsiteSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BookingVisibilityTest extends TestCase
{
    use RefreshDatabase;

    public function test_pos_appointment_list_requires_authentication_and_a_branch(): void
    {
        $this->getJson('/api/v1/pos/appointments')->assertUnauthorized();
        $this->actingAsSuperAdmin();
        $this->getJson('/api/v1/pos/appointments')->assertUnprocessable()->assertJsonValidationErrors('branch_uuid');
        $this->withHeader('X-Branch', $this->defaultBranch->uuid)->getJson('/api/v1/pos/appointments')->assertOk();
    }

    public function test_web_and_pos_bookings_are_visible_only_to_their_branch_and_super_admin(): void
    {
        $city = Branch::factory()->create(['name' => 'City Branch', 'code' => 'CITY']);
        $service = Service::factory()->create();
        $date = now()->addDay()->setTime(12, 0);
        $hours = array_fill_keys(
            ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
            ['open' => '00:00', 'close' => '23:59', 'closed' => false],
        );
        WebsiteSetting::query()->create(['salon_name' => 'Test Salon', 'business_hours' => $hours]);
        $payload = [
            'name' => 'Shared Customer', 'phone' => '+92 300 1234567',
            'service_uuids' => [$service->uuid], 'scheduled_at' => $date->toIso8601String(),
        ];
        $expected = [];

        // Guest requests first: no signed-in branch can influence website bookings.
        foreach ([$this->defaultBranch, $city] as $branch) {
            $response = $this->postJson('/api/v1/public/appointments', [...$payload, 'branch_uuid' => $branch->uuid])
                ->assertCreated()->assertJsonPath('data.0.branch.uuid', $branch->uuid);
            $expected[$branch->uuid][] = $response->json('data.0.uuid');
        }

        foreach ([$this->defaultBranch, $city] as $branch) {
            $this->actingAsPosUser($branch);
            $other = $branch->is($city) ? $this->defaultBranch : $city;
            // Header/payload tampering must not move a POS booking to another branch.
            $this->withHeader('X-Branch', $other->uuid);
            $response = $this->postJson('/api/v1/pos/appointments', [...$payload, 'branch_uuid' => $other->uuid])
                ->assertCreated()->assertJsonPath('data.0.branch.uuid', $branch->uuid);
            $expected[$branch->uuid][] = $response->json('data.0.uuid');
            $sale = $this->postJson('/api/v1/pos/checkout', $this->posSale($payload, $branch))
                ->assertCreated()->assertJsonPath('data.bookings.0.branch.uuid', $branch->uuid);
            $expected[$branch->uuid][] = $sale->json('data.bookings.0.uuid');
        }

        // The desktop tab must see both website requests and till bookings,
        // even when a client sends a different branch or asks for all branches.
        foreach ([$this->defaultBranch, $city] as $branch) {
            $this->actingAsPosUser($branch);
            $other = $branch->is($city) ? $this->defaultBranch : $city;
            foreach (['all', $other->uuid] as $header) {
                $this->withHeader('X-Branch', $header);
                $url = '/api/v1/pos/appointments?date_from='.$date->toDateString().'&date_to='.$date->toDateString().'&per_page=2&branch='.$other->uuid;
                $first = $this->getJson($url)->assertOk()->assertJsonPath('meta.total', 3)->assertJsonPath('meta.last_page', 2)->json('data');
                $second = $this->getJson($url.'&page=2')->assertOk()->json('data');
                $this->assertEqualsCanonicalizing($expected[$branch->uuid], array_column([...$first, ...$second], 'uuid'));
            }
            $foreign = $expected[$other->uuid][0];
            // The admin panel's diary is closed to a till altogether (PosLeastPrivilegeTest).
            $this->getJson('/api/v1/appointments/'.$foreign)->assertForbidden();
            $this->postJson('/api/v1/appointments/'.$foreign.'/approve')->assertNotFound();
            $this->postJson('/api/v1/pos/appointments/'.$foreign.'/checkout', [])->assertNotFound();
        }

        $customer = Customer::query()->where('phone', $payload['phone'])->firstOrFail();
        foreach ([$this->defaultBranch, $city] as $branch) {
            $this->actingAsBranchAdmin($branch);
            $other = $branch->is($city) ? $this->defaultBranch : $city;
            $this->withHeader('X-Branch', 'all');
            foreach (['', '?search=Shared', '?branch='.$other->uuid] as $query) {
                $rows = $this->getJson('/api/v1/appointments'.$query)->assertOk()->assertJsonPath('meta.total', 3)->json('data');
                $this->assertEqualsCanonicalizing($expected[$branch->uuid], array_column($rows, 'uuid'));
            }
            $history = $this->getJson('/api/v1/customers/'.$customer->uuid.'/appointments')->assertOk()->json('data');
            $this->assertEqualsCanonicalizing($expected[$branch->uuid], array_column($history, 'uuid'));
            $days = $this->getJson('/api/v1/appointments/calendar?year='.$date->year.'&month='.$date->month)->assertOk()->json('data.days');
            $this->assertEqualsCanonicalizing($expected[$branch->uuid], collect($days)->flatten(1)->pluck('uuid')->all());

            $foreign = $expected[$other->uuid][0];
            $this->getJson('/api/v1/appointments/'.$foreign)->assertNotFound();
            $this->postJson('/api/v1/appointments/'.$foreign.'/approve')->assertNotFound();
            $this->postJson('/api/v1/appointments/'.$foreign.'/cancel')->assertNotFound();
            $this->deleteJson('/api/v1/appointments/'.$foreign)->assertNotFound();
            $this->assertSame('pending', Booking::query()->where('uuid', $foreign)->firstOrFail()->status->value);
        }

        $this->actingAsSuperAdmin();
        $all = array_merge(...array_values($expected));
        $rows = $this->withHeader('X-Branch', 'all')->getJson('/api/v1/appointments')->assertOk()->assertJsonPath('meta.total', 6)->json('data');
        $this->assertEqualsCanonicalizing($all, array_column($rows, 'uuid'));
        foreach ([$this->defaultBranch, $city] as $branch) {
            $rows = $this->withHeader('X-Branch', $branch->uuid)->getJson('/api/v1/appointments')->assertOk()->json('data');
            $this->assertEqualsCanonicalizing($expected[$branch->uuid], array_column($rows, 'uuid'));
        }
        $this->withHeader('X-Branch', 'all')->getJson('/api/v1/appointments')->assertOk()->assertJsonPath('meta.total', 6);
    }
}
