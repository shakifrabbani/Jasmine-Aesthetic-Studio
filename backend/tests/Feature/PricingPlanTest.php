<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\PricingPlan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PricingPlanTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    public function test_guest_cannot_list_pricing_plans(): void
    {
        $this->getJson('/api/v1/pricing-plans')->assertStatus(401);
    }

    public function test_admin_can_create_a_pricing_plan_with_features(): void
    {
        $this->actingAsAdmin();

        $response = $this->postJson('/api/v1/pricing-plans', [
            'name' => 'Gold Plan',
            'price' => 199,
            'billing_period' => 'monthly',
            'currency' => 'AED',
            'features' => ['Unlimited bookings', 'Priority support'],
            'status' => 'published',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.name', 'Gold Plan')
            ->assertJsonPath('data.slug', 'gold-plan')
            ->assertJsonPath('data.features', ['Unlimited bookings', 'Priority support'])
            ->assertJsonPath('data.status', 'published');

        $this->assertDatabaseHas('pricing_plans', ['name' => 'Gold Plan', 'price' => 199.00]);
    }

    public function test_creating_a_pricing_plan_requires_a_name_and_price(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/pricing-plans', ['billing_period' => 'monthly', 'status' => 'draft'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'price']);
    }

    public function test_admin_can_update_a_pricing_plan(): void
    {
        $this->actingAsAdmin();
        $plan = PricingPlan::factory()->create(['name' => 'Old Name']);

        $this->putJson("/api/v1/pricing-plans/{$plan->uuid}", [
            'name' => 'New Name',
            'price' => 250,
            'billing_period' => $plan->billing_period->value,
            'status' => $plan->status->value,
        ])->assertStatus(200)->assertJsonPath('data.name', 'New Name');

        $this->assertDatabaseHas('pricing_plans', ['uuid' => $plan->uuid, 'name' => 'New Name']);
    }

    public function test_admin_can_soft_delete_and_restore_a_pricing_plan(): void
    {
        $this->actingAsAdmin();
        $plan = PricingPlan::factory()->create();

        $this->deleteJson("/api/v1/pricing-plans/{$plan->uuid}")->assertStatus(200);
        $this->assertSoftDeleted('pricing_plans', ['uuid' => $plan->uuid]);

        $this->postJson("/api/v1/pricing-plans/{$plan->uuid}/restore")->assertStatus(200);
        $this->assertDatabaseHas('pricing_plans', ['uuid' => $plan->uuid, 'deleted_at' => null]);
    }

    public function test_admin_can_duplicate_a_pricing_plan(): void
    {
        $this->actingAsAdmin();
        $plan = PricingPlan::factory()->create(['name' => 'Silver Plan', 'is_popular' => true, 'status' => 'published']);

        $response = $this->postJson("/api/v1/pricing-plans/{$plan->uuid}/duplicate")->assertStatus(201);

        $response->assertJsonPath('data.name', 'Silver Plan (Copy)')
            ->assertJsonPath('data.status', 'draft')
            ->assertJsonPath('data.is_popular', false);
        $this->assertDatabaseCount('pricing_plans', 2);
    }

    public function test_admin_can_reorder_pricing_plans(): void
    {
        $this->actingAsAdmin();
        $first = PricingPlan::factory()->create(['display_order' => 0]);
        $second = PricingPlan::factory()->create(['display_order' => 1]);

        $this->postJson('/api/v1/pricing-plans/reorder', ['uuids' => [$second->uuid, $first->uuid]])
            ->assertStatus(200);

        $this->assertDatabaseHas('pricing_plans', ['uuid' => $second->uuid, 'display_order' => 0]);
        $this->assertDatabaseHas('pricing_plans', ['uuid' => $first->uuid, 'display_order' => 1]);
    }

    public function test_admin_can_bulk_update_status(): void
    {
        $this->actingAsAdmin();
        $plans = PricingPlan::factory()->count(3)->draft()->create();

        $this->postJson('/api/v1/pricing-plans/bulk-status', [
            'uuids' => $plans->pluck('uuid')->all(),
            'status' => 'published',
        ])->assertStatus(200)->assertJsonPath('data.updated', 3);

        $this->assertDatabaseCount('pricing_plans', 3);
        $this->assertSame(3, PricingPlan::where('status', 'published')->count());
    }

    public function test_admin_can_bulk_delete_pricing_plans(): void
    {
        $this->actingAsAdmin();
        $plans = PricingPlan::factory()->count(2)->create();

        $this->postJson('/api/v1/pricing-plans/bulk-delete', ['uuids' => $plans->pluck('uuid')->all()])
            ->assertStatus(200)
            ->assertJsonPath('data.deleted', 2);

        foreach ($plans as $plan) {
            $this->assertSoftDeleted('pricing_plans', ['uuid' => $plan->uuid]);
        }
    }

    public function test_pricing_plans_can_be_filtered_by_status(): void
    {
        $this->actingAsAdmin();
        PricingPlan::factory()->draft()->count(2)->create();
        PricingPlan::factory()->count(3)->create(); // published, per factory default

        $response = $this->getJson('/api/v1/pricing-plans?filter[status]=draft')->assertStatus(200);

        $this->assertSame(2, $response->json('meta.total'));
    }

    public function test_pricing_plans_are_paginated(): void
    {
        $this->actingAsAdmin();
        PricingPlan::factory()->count(5)->create();

        $response = $this->getJson('/api/v1/pricing-plans?per_page=2')->assertStatus(200);

        $this->assertCount(2, $response->json('data'));
        $this->assertSame(5, $response->json('meta.total'));
        $this->assertSame(3, $response->json('meta.last_page'));
    }
}
