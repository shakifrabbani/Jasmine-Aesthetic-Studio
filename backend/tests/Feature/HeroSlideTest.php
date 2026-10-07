<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\HeroSlide;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class HeroSlideTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    public function test_guest_cannot_list_hero_slides(): void
    {
        $this->getJson('/api/v1/hero-slides')->assertStatus(401);
    }

    public function test_admin_can_create_a_hero_slide_with_images(): void
    {
        Storage::fake('public');
        $this->actingAsAdmin();

        $response = $this->post('/api/v1/hero-slides', [
            'heading' => 'Elevate Your',
            'highlighted_heading' => 'Beauty Ritual',
            'status' => 'active',
            'hero_image' => UploadedFile::fake()->image('hero.jpg', 1200, 800),
            'background_image' => UploadedFile::fake()->image('bg.jpg', 1920, 1080),
        ]);

        $response->assertStatus(201)->assertJsonPath('data.heading', 'Elevate Your');
        Storage::disk('public')->assertExists($response->json('data.hero_image_path'));
        Storage::disk('public')->assertExists($response->json('data.background_image_path'));
    }

    public function test_creating_a_hero_slide_requires_a_heading_and_status(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/hero-slides', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['heading', 'status']);
    }

    public function test_new_hero_slide_defaults_to_next_display_order(): void
    {
        $this->actingAsAdmin();
        HeroSlide::factory()->create(['display_order' => 0]);
        HeroSlide::factory()->create(['display_order' => 1]);

        $response = $this->postJson('/api/v1/hero-slides', ['heading' => 'Third Slide', 'status' => 'active']);

        $response->assertStatus(201)->assertJsonPath('data.display_order', 2);
    }

    public function test_admin_can_update_a_hero_slide(): void
    {
        $this->actingAsAdmin();
        $slide = HeroSlide::factory()->create(['heading' => 'Old Heading']);

        $this->putJson("/api/v1/hero-slides/{$slide->uuid}", [
            'heading' => 'New Heading',
            'status' => 'active',
        ])->assertStatus(200)->assertJsonPath('data.heading', 'New Heading');
    }

    public function test_admin_can_activate_and_deactivate_a_hero_slide(): void
    {
        $this->actingAsAdmin();
        $slide = HeroSlide::factory()->create(['status' => 'active']);

        $this->postJson("/api/v1/hero-slides/{$slide->uuid}/deactivate")
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'inactive');

        $this->postJson("/api/v1/hero-slides/{$slide->uuid}/activate")
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'active');
    }

    public function test_admin_can_soft_delete_and_restore_a_hero_slide(): void
    {
        $this->actingAsAdmin();
        $slide = HeroSlide::factory()->create();

        $this->deleteJson("/api/v1/hero-slides/{$slide->uuid}")->assertStatus(200);
        $this->assertSoftDeleted('hero_slides', ['uuid' => $slide->uuid]);

        $this->postJson("/api/v1/hero-slides/{$slide->uuid}/restore")->assertStatus(200);
        $this->assertDatabaseHas('hero_slides', ['uuid' => $slide->uuid, 'deleted_at' => null]);
    }

    public function test_admin_can_reorder_hero_slides(): void
    {
        $this->actingAsAdmin();
        $first = HeroSlide::factory()->create(['display_order' => 0]);
        $second = HeroSlide::factory()->create(['display_order' => 1]);

        $this->postJson('/api/v1/hero-slides/reorder', ['uuids' => [$second->uuid, $first->uuid]])
            ->assertStatus(200);

        $this->assertDatabaseHas('hero_slides', ['uuid' => $second->uuid, 'display_order' => 0]);
        $this->assertDatabaseHas('hero_slides', ['uuid' => $first->uuid, 'display_order' => 1]);
    }
}
