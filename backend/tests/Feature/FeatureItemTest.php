<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\FeatureItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class FeatureItemTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    public function test_guest_cannot_list_feature_items(): void
    {
        $this->getJson('/api/v1/feature-items')->assertStatus(401);
    }

    public function test_admin_can_create_a_feature_item(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/feature-items', [
            'group' => 'why_choose_us',
            'icon' => 'sparkles',
            'title' => 'Premium Products',
            'status' => 'active',
        ])->assertStatus(201)->assertJsonPath('data.group', 'why_choose_us');
    }

    /** About's Features and Why Choose Us share one table but must order independently. */
    public function test_display_order_is_scoped_per_group(): void
    {
        $this->actingAsAdmin();
        FeatureItem::factory()->create(['group' => 'about', 'display_order' => 0]);
        FeatureItem::factory()->create(['group' => 'about', 'display_order' => 1]);
        FeatureItem::factory()->create(['group' => 'why_choose_us', 'display_order' => 0]);

        $response = $this->postJson('/api/v1/feature-items', [
            'group' => 'why_choose_us',
            'title' => 'New Reason',
            'status' => 'active',
        ]);

        $response->assertStatus(201)->assertJsonPath('data.display_order', 1);
    }

    public function test_admin_can_filter_feature_items_by_group(): void
    {
        $this->actingAsAdmin();
        FeatureItem::factory()->count(2)->create(['group' => 'about']);
        FeatureItem::factory()->create(['group' => 'why_choose_us']);

        $response = $this->getJson('/api/v1/feature-items?filter[group]=about')->assertStatus(200);

        $this->assertSame(2, $response->json('meta.total'));
    }

    public function test_admin_can_activate_and_deactivate_a_feature_item(): void
    {
        $this->actingAsAdmin();
        $item = FeatureItem::factory()->create(['status' => 'active']);

        $this->postJson("/api/v1/feature-items/{$item->uuid}/deactivate")
            ->assertStatus(200)->assertJsonPath('data.status', 'inactive');

        $this->postJson("/api/v1/feature-items/{$item->uuid}/activate")
            ->assertStatus(200)->assertJsonPath('data.status', 'active');
    }

    public function test_admin_can_soft_delete_and_restore_a_feature_item(): void
    {
        $this->actingAsAdmin();
        $item = FeatureItem::factory()->create();

        $this->deleteJson("/api/v1/feature-items/{$item->uuid}")->assertStatus(200);
        $this->assertSoftDeleted('feature_items', ['uuid' => $item->uuid]);

        $this->postJson("/api/v1/feature-items/{$item->uuid}/restore")->assertStatus(200);
        $this->assertDatabaseHas('feature_items', ['uuid' => $item->uuid, 'deleted_at' => null]);
    }
}
