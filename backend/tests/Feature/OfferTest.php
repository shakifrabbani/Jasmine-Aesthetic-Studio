<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Offer;
use App\Models\Service;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OfferTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    public function test_guest_cannot_list_offers(): void
    {
        $this->getJson('/api/v1/offers')->assertStatus(401);
    }

    public function test_admin_can_create_an_offer_with_a_banner_image(): void
    {
        Storage::fake('public');
        $this->actingAsAdmin();

        $response = $this->post('/api/v1/offers', [
            'name' => 'Summer Sale',
            'discount_type' => 'percentage',
            'discount_value' => 20,
            'starts_at' => Carbon::now()->subDay()->toDateTimeString(),
            'ends_at' => Carbon::now()->addMonth()->toDateTimeString(),
            'status' => 'active',
            'banner_image' => UploadedFile::fake()->image('banner.jpg', 1200, 400),
        ]);

        $response->assertStatus(201)->assertJsonPath('data.name', 'Summer Sale');
        $path = $response->json('data.banner_image_path');
        $this->assertNotNull($path);
        Storage::disk('public')->assertExists($path);
    }

    public function test_end_date_must_be_after_start_date(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/offers', [
            'name' => 'Bad Offer',
            'discount_type' => 'fixed',
            'discount_value' => 10,
            'starts_at' => Carbon::now()->toDateTimeString(),
            'ends_at' => Carbon::now()->subDay()->toDateTimeString(),
            'status' => 'active',
        ])->assertStatus(422)->assertJsonValidationErrors(['ends_at']);
    }

    public function test_percentage_discount_cannot_exceed_100(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/offers', [
            'name' => 'Too Much Off',
            'discount_type' => 'percentage',
            'discount_value' => 150,
            'starts_at' => Carbon::now()->toDateTimeString(),
            'ends_at' => Carbon::now()->addWeek()->toDateTimeString(),
            'status' => 'active',
        ])->assertStatus(422)->assertJsonValidationErrors(['discount_value']);
    }

    /** The explicit "test offer status" requirement: upcoming/active/expired/inactive is computed, not stored. */
    public function test_offer_availability_is_computed_from_dates_and_status(): void
    {
        $this->actingAsAdmin();
        $now = Carbon::now();

        $upcoming = Offer::factory()->create(['starts_at' => $now->copy()->addWeek(), 'ends_at' => $now->copy()->addWeeks(2), 'status' => 'active']);
        $active = Offer::factory()->create(['starts_at' => $now->copy()->subDay(), 'ends_at' => $now->copy()->addDay(), 'status' => 'active']);
        $expired = Offer::factory()->create(['starts_at' => $now->copy()->subWeeks(2), 'ends_at' => $now->copy()->subWeek(), 'status' => 'active']);
        // Inside the active window, but manually turned off — must read as
        // inactive, not active, regardless of the dates.
        $manuallyOff = Offer::factory()->create(['starts_at' => $now->copy()->subDay(), 'ends_at' => $now->copy()->addDay(), 'status' => 'inactive']);

        $this->assertSame('upcoming', $upcoming->availability()->value);
        $this->assertSame('active', $active->availability()->value);
        $this->assertSame('expired', $expired->availability()->value);
        $this->assertSame('inactive', $manuallyOff->availability()->value);

        $this->getJson("/api/v1/offers/{$active->uuid}")->assertJsonPath('data.availability', 'active');
        $this->getJson("/api/v1/offers/{$manuallyOff->uuid}")->assertJsonPath('data.availability', 'inactive');
    }

    public function test_admin_can_activate_and_deactivate_an_offer(): void
    {
        $this->actingAsAdmin();
        $offer = Offer::factory()->create(['status' => 'active']);

        $this->postJson("/api/v1/offers/{$offer->uuid}/deactivate")
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'inactive');

        $this->postJson("/api/v1/offers/{$offer->uuid}/activate")
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'active');
    }

    public function test_admin_can_duplicate_an_offer_and_the_copy_is_inactive(): void
    {
        $this->actingAsAdmin();
        $offer = Offer::factory()->create(['name' => 'Winter Sale', 'status' => 'active']);

        $this->postJson("/api/v1/offers/{$offer->uuid}/duplicate")
            ->assertStatus(201)
            ->assertJsonPath('data.name', 'Winter Sale (Copy)')
            ->assertJsonPath('data.status', 'inactive')
            ->assertJsonPath('data.usage_count', 0);
    }

    public function test_offer_can_be_scoped_to_specific_services(): void
    {
        $this->actingAsAdmin();
        $service = Service::factory()->create();

        $response = $this->postJson('/api/v1/offers', [
            'name' => 'Service Offer',
            'discount_type' => 'fixed',
            'discount_value' => 15,
            'starts_at' => Carbon::now()->toDateTimeString(),
            'ends_at' => Carbon::now()->addWeek()->toDateTimeString(),
            'status' => 'active',
            'service_uuids' => [$service->uuid],
        ]);

        $response->assertStatus(201);
        $this->assertCount(1, $response->json('data.applicable_services'));
        $this->assertSame($service->uuid, $response->json('data.applicable_services.0.uuid'));
    }

    public function test_admin_can_soft_delete_and_restore_an_offer(): void
    {
        $this->actingAsAdmin();
        $offer = Offer::factory()->create();

        $this->deleteJson("/api/v1/offers/{$offer->uuid}")->assertStatus(200);
        $this->assertSoftDeleted('offers', ['uuid' => $offer->uuid]);

        $this->postJson("/api/v1/offers/{$offer->uuid}/restore")->assertStatus(200);
        $this->assertDatabaseHas('offers', ['uuid' => $offer->uuid, 'deleted_at' => null]);
    }
}
