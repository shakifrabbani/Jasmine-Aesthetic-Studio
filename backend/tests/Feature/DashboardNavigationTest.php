<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Branch;
use App\Models\Payment;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardNavigationTest extends TestCase
{
    use RefreshDatabase;

    public function test_status_card_filters_match_dashboard_groups_and_remain_branch_scoped(): void
    {
        $city = Branch::factory()->create();
        foreach ([$this->defaultBranch, $city] as $branch) {
            foreach (['pending', 'approved', 'completed', 'cancelled', 'rejected', 'no_show'] as $status) {
                Booking::factory()->create(['branch_id' => $branch->id, 'staff_id' => null, 'status' => $status]);
            }
        }
        $this->actingAsSuperAdmin();
        $this->getJson('/api/v1/appointments?status_group=pending_group')->assertOk()->assertJsonPath('meta.total', 4);
        $this->getJson('/api/v1/appointments?status_group=cancelled_group')->assertOk()->assertJsonPath('meta.total', 6);
        $this->getJson('/api/v1/appointments?filter[status]=completed')->assertOk()->assertJsonPath('meta.total', 2);

        $this->actingAsBranchAdmin($city);
        $pending = $this->withHeader('X-Branch', 'all')->getJson('/api/v1/appointments?status_group=pending_group')
            ->assertOk()->assertJsonPath('meta.total', 2)->json('data');
        $this->assertEqualsCanonicalizing(['pending', 'approved'], array_column($pending, 'status'));
        foreach ($pending as $row) {
            $this->assertSame($city->uuid, $row['branch']['uuid']);
        }
        $this->getJson('/api/v1/appointments?status_group=cancelled_group')->assertOk()->assertJsonPath('meta.total', 3);
        $this->getJson('/api/v1/appointments')->assertOk()->assertJsonPath('meta.total', 6);
    }

    public function test_today_payment_link_excludes_other_dates_refunds_and_other_branches(): void
    {
        $city = Branch::factory()->create();
        foreach ([$this->defaultBranch, $city] as $branch) {
            Payment::factory()->create(['branch_id' => $branch->id, 'paid_at' => today(), 'amount' => 100]);
            Payment::factory()->create(['branch_id' => $branch->id, 'paid_at' => today()->subDay(), 'amount' => 200]);
            Payment::factory()->create(['branch_id' => $branch->id, 'paid_at' => today(), 'status' => 'refunded', 'amount' => 300]);
        }
        $url = '/api/v1/payments?filter[status]=completed&date_from='.today()->toDateString().'&date_to='.today()->toDateString();
        $this->actingAsSuperAdmin();
        $this->getJson($url)->assertOk()->assertJsonPath('meta.total', 2);
        $this->actingAsBranchAdmin($city);
        $this->withHeader('X-Branch', 'all')->getJson($url)->assertOk()->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.branch.uuid', $city->uuid)->assertJsonPath('data.0.amount', 100);
    }
}
