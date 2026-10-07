<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Media;
use App\Models\MediaFolder;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MediaTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    public function test_guest_cannot_list_media(): void
    {
        $this->getJson('/api/v1/media')->assertStatus(401);
    }

    public function test_admin_can_upload_a_single_image_and_dimensions_are_captured(): void
    {
        Storage::fake('public');
        $this->actingAsAdmin();

        $response = $this->post('/api/v1/media', [
            'file' => UploadedFile::fake()->image('photo.jpg', 800, 600),
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.width', 800)
            ->assertJsonPath('data.height', 600)
            ->assertJsonPath('data.extension', 'jpg');

        Storage::disk('public')->assertExists(Media::first()->path);
        $this->assertDatabaseCount('media', 1);
    }

    public function test_admin_can_upload_multiple_images_at_once(): void
    {
        Storage::fake('public');
        $this->actingAsAdmin();

        $response = $this->post('/api/v1/media/bulk-upload', [
            'files' => [
                UploadedFile::fake()->image('one.png', 400, 400),
                UploadedFile::fake()->image('two.webp', 500, 500),
            ],
        ]);

        $response->assertStatus(201);
        $this->assertCount(2, $response->json('data'));
        $this->assertDatabaseCount('media', 2);
    }

    public function test_upload_rejects_a_disallowed_file_type(): void
    {
        Storage::fake('public');
        $this->actingAsAdmin();

        $this->post('/api/v1/media', [
            'file' => UploadedFile::fake()->create('document.pdf', 100, 'application/pdf'),
        ])->assertStatus(422)->assertJsonValidationErrors(['file']);
    }

    public function test_upload_rejects_a_file_over_the_size_limit(): void
    {
        Storage::fake('public');
        $this->actingAsAdmin();

        // max:5120 is in kilobytes — 6MB exceeds it.
        $this->post('/api/v1/media', [
            'file' => UploadedFile::fake()->image('huge.jpg')->size(6000),
        ])->assertStatus(422)->assertJsonValidationErrors(['file']);
    }

    public function test_admin_can_rename_media_and_move_it_to_a_folder(): void
    {
        Storage::fake('public');
        $this->actingAsAdmin();
        $media = Media::factory()->create(['name' => 'Old Name']);
        $folder = MediaFolder::factory()->create();

        $this->putJson("/api/v1/media/{$media->uuid}", [
            'name' => 'New Name',
            'folder_uuid' => $folder->uuid,
        ])->assertStatus(200)
            ->assertJsonPath('data.name', 'New Name')
            ->assertJsonPath('data.folder.uuid', $folder->uuid);
    }

    public function test_admin_can_move_media_back_to_unfiled(): void
    {
        $this->actingAsAdmin();
        $folder = MediaFolder::factory()->create();
        $media = Media::factory()->create(['folder_id' => $folder->id]);

        $this->putJson("/api/v1/media/{$media->uuid}", [
            'name' => $media->name,
            'folder_uuid' => null,
        ])->assertStatus(200)->assertJsonPath('data.folder', null);
    }

    public function test_media_can_be_filtered_by_folder(): void
    {
        $this->actingAsAdmin();
        $folder = MediaFolder::factory()->create();
        Media::factory()->count(2)->create(['folder_id' => $folder->id]);
        Media::factory()->create(['folder_id' => null]);

        $response = $this->getJson("/api/v1/media?filter[folder]={$folder->uuid}")->assertStatus(200);

        $this->assertSame(2, $response->json('meta.total'));
    }

    public function test_media_can_be_searched_by_name(): void
    {
        $this->actingAsAdmin();
        Media::factory()->create(['name' => 'Findable Banner']);
        Media::factory()->create(['name' => 'Something Else']);

        $response = $this->getJson('/api/v1/media?search=Findable')->assertStatus(200);

        $this->assertSame(1, $response->json('meta.total'));
    }

    public function test_media_is_paginated(): void
    {
        $this->actingAsAdmin();
        Media::factory()->count(5)->create();

        $response = $this->getJson('/api/v1/media?per_page=2')->assertStatus(200);

        $this->assertCount(2, $response->json('data'));
        $this->assertSame(3, $response->json('meta.last_page'));
    }

    public function test_admin_can_soft_delete_and_restore_media(): void
    {
        $this->actingAsAdmin();
        $media = Media::factory()->create();

        $this->deleteJson("/api/v1/media/{$media->uuid}")->assertStatus(200);
        $this->assertSoftDeleted('media', ['uuid' => $media->uuid]);

        $response = $this->getJson('/api/v1/media/trashed')->assertStatus(200);
        $this->assertSame(1, $response->json('meta.total'));

        $this->postJson("/api/v1/media/{$media->uuid}/restore")->assertStatus(200);
        $this->assertDatabaseHas('media', ['uuid' => $media->uuid, 'deleted_at' => null]);
    }

    /** The explicit "test media selection" requirement — the media a MediaPicker offers is exactly what GET /api/v1/media returns, so picking is really just this same listing endpoint. */
    public function test_media_list_returns_a_usable_url_for_selection(): void
    {
        $this->actingAsAdmin();
        $media = Media::factory()->create();

        $response = $this->getJson('/api/v1/media')->assertStatus(200);

        $this->assertNotEmpty($response->json('data.0.url'));
        $this->assertStringContainsString($media->path, $response->json('data.0.url'));
    }
}
