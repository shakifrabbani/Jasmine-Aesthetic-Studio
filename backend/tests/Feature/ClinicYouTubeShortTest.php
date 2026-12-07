<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Clinic\YouTubeShort;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ClinicYouTubeShortTest extends TestCase
{
    use RefreshDatabase;

    private const string API = '/api/v1/clinic/youtube-shorts';

    private function asRole(string $role): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => UserRole::ClinicStaff, 'clinic_role' => $role, 'branch_id' => null]), ['*']);
    }

    public function test_channel_shorts_are_seeded_and_the_public_payload_is_safe(): void
    {
        $shorts = $this->getJson('/api/v1/public/clinic')->assertOk()->json('data.youtube_shorts');
        $this->assertCount(12, $shorts);
        $this->assertSame('YqKunLE6ARk', $shorts[0]['video_id']);
        $this->assertSame(['uuid', 'title', 'video_id', 'youtube_url', 'thumbnail_url'], array_keys($shorts[0]));
    }

    public function test_admin_can_create_edit_order_hide_and_delete_a_short(): void
    {
        $this->asRole('admin');
        $uuid = $this->postJson(self::API, ['title' => 'New Short', 'youtube_url' => 'https://youtu.be/abcdefghijk?si=share'])
            ->assertCreated()->assertJsonPath('data.youtube_url', 'https://www.youtube.com/shorts/abcdefghijk')->json('data.uuid');
        $this->putJson(self::API.'/'.$uuid, ['title' => 'Updated', 'display_order' => 0])
            ->assertOk()->assertJsonPath('data.video_id', 'abcdefghijk');
        $this->getJson('/api/v1/public/clinic')->assertJsonPath('data.youtube_shorts.0.title', 'Updated');
        $this->putJson(self::API.'/'.$uuid, ['youtube_url' => 'https://m.youtube.com/watch?v=lmnopqrstuv', 'show_on_website' => false])
            ->assertOk()->assertJsonPath('data.video_id', 'lmnopqrstuv');
        $this->getJson('/api/v1/public/clinic')->assertJsonCount(12, 'data.youtube_shorts');
        $this->putJson(self::API.'/'.$uuid, ['show_on_website' => true])->assertOk();
        $this->getJson('/api/v1/public/clinic')->assertJsonCount(13, 'data.youtube_shorts');
        $this->deleteJson(self::API.'/'.$uuid)->assertOk();
        $this->getJson('/api/v1/public/clinic')->assertJsonCount(12, 'data.youtube_shorts');
        $this->assertSoftDeleted('clinic_youtube_shorts', ['uuid' => $uuid]);
        $this->postJson(self::API, ['title' => 'Added again', 'youtube_url' => 'https://www.youtube.com/shorts/lmnopqrstuv'])->assertCreated();
    }

    public function test_links_are_validated_and_duplicates_cannot_bypass_normalization(): void
    {
        $this->asRole('admin');
        foreach ([
            'https://www.youtube.com/@JasmineskinclinicDepalpur/shorts',
            'https://youtube.com.evil.test/shorts/abcdefghijk',
            'https://youtube.com@evil.test/shorts/abcdefghijk',
            'https://evil.test/abcdefghijk', 'javascript:alert(1)',
            'https://www.youtube.com/shorts/short',
            'https://www.youtube.com/watch?v[]=abcdefghijk',
            'https://www.youtube.com:444/shorts/abcdefghijk',
        ] as $url) {
            $this->postJson(self::API, ['title' => 'Invalid', 'youtube_url' => $url])->assertUnprocessable()->assertJsonValidationErrors('youtube_url');
        }
        $this->postJson(self::API, ['title' => 'Duplicate', 'youtube_url' => 'https://youtu.be/YqKunLE6ARk?si=other'])
            ->assertUnprocessable()->assertJsonValidationErrors('youtube_url');
        $this->postJson(self::API, ['title' => '', 'youtube_url' => 'https://youtu.be/abcdefghijk', 'display_order' => -1])
            ->assertUnprocessable()->assertJsonValidationErrors(['title', 'display_order']);
    }

    public function test_management_requires_a_clinic_or_super_admin(): void
    {
        $uuid = YouTubeShort::query()->firstOrFail()->uuid;
        $this->getJson(self::API)->assertUnauthorized();
        foreach (['doctor', 'receptionist', 'pharmacist'] as $role) {
            $this->asRole($role);
            $this->getJson(self::API)->assertForbidden();
            $this->postJson(self::API, [])->assertForbidden();
            $this->putJson(self::API.'/'.$uuid, ['title' => 'Changed'])->assertForbidden();
            $this->deleteJson(self::API.'/'.$uuid)->assertForbidden();
        }
        $this->actingAsBranchAdmin();
        $this->getJson(self::API)->assertForbidden();
        $this->actingAsSuperAdmin();
        $this->getJson(self::API)->assertOk();
    }
}
