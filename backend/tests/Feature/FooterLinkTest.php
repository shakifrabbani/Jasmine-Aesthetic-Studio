<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\FooterLink;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class FooterLinkTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    public function test_guest_cannot_list_footer_links(): void
    {
        $this->getJson('/api/v1/footer-links')->assertStatus(401);
    }

    public function test_admin_can_create_a_footer_link(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/footer-links', [
            'group' => 'quick_links',
            'label' => 'About Us',
            'url' => '/about',
        ])->assertStatus(201)->assertJsonPath('data.label', 'About Us');
    }

    public function test_display_order_is_scoped_per_group(): void
    {
        $this->actingAsAdmin();
        FooterLink::factory()->create(['group' => 'quick_links', 'display_order' => 0]);
        FooterLink::factory()->create(['group' => 'services_links', 'display_order' => 0]);
        FooterLink::factory()->create(['group' => 'services_links', 'display_order' => 1]);

        $response = $this->postJson('/api/v1/footer-links', [
            'group' => 'quick_links',
            'label' => 'Contact',
            'url' => '/contact',
        ]);

        $response->assertStatus(201)->assertJsonPath('data.display_order', 1);
    }

    public function test_admin_can_update_and_reorder_footer_links(): void
    {
        $this->actingAsAdmin();
        $first = FooterLink::factory()->create(['group' => 'quick_links', 'display_order' => 0]);
        $second = FooterLink::factory()->create(['group' => 'quick_links', 'display_order' => 1]);

        $this->putJson("/api/v1/footer-links/{$first->uuid}", [
            'group' => 'quick_links',
            'label' => 'Updated Label',
            'url' => $first->url,
        ])->assertStatus(200)->assertJsonPath('data.label', 'Updated Label');

        $this->postJson('/api/v1/footer-links/reorder', ['uuids' => [$second->uuid, $first->uuid]])
            ->assertStatus(200);

        $this->assertDatabaseHas('footer_links', ['uuid' => $second->uuid, 'display_order' => 0]);
        $this->assertDatabaseHas('footer_links', ['uuid' => $first->uuid, 'display_order' => 1]);
    }

    public function test_admin_can_soft_delete_and_restore_a_footer_link(): void
    {
        $this->actingAsAdmin();
        $link = FooterLink::factory()->create();

        $this->deleteJson("/api/v1/footer-links/{$link->uuid}")->assertStatus(200);
        $this->assertSoftDeleted('footer_links', ['uuid' => $link->uuid]);

        $this->postJson("/api/v1/footer-links/{$link->uuid}/restore")->assertStatus(200);
        $this->assertDatabaseHas('footer_links', ['uuid' => $link->uuid, 'deleted_at' => null]);
    }
}
