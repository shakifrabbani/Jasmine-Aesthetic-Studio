<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Clinic\Setting;
use App\Models\Clinic\Staff;
use App\Models\Service;
use App\Models\User;
use Database\Seeders\JasmineClinicProfileSeeder;
use Database\Seeders\JasmineMenuSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** The clinic's details from its previous website, and its social profiles. */
class ClinicProfileTest extends TestCase
{
    use RefreshDatabase;

    private function tinyJpeg(): string
    {
        $image = imagecreatetruecolor(4, 4);
        ob_start();
        imagejpeg($image);

        return (string) ob_get_clean();
    }

    public function test_the_old_sites_details_fill_only_what_is_empty(): void
    {
        Storage::fake('public');
        Http::fake(['jasmineskinclinic.com/*' => Http::response($this->tinyJpeg(), 200, ['Content-Type' => 'image/jpeg'])]);
        $this->seed(JasmineMenuSeeder::class);
        Setting::current()->update(['phone' => '0311 2222505', 'email' => 'owner@example.com']);

        $this->seed(JasmineClinicProfileSeeder::class);

        $settings = Setting::current();
        $this->assertSame('owner@example.com', $settings->email, 'what the owner wrote is kept');
        $this->assertSame('0311 2222505', $settings->phone);
        $this->assertSame(['0311 2222506', 'Depalpur', '09:00', '21:00'], [$settings->whatsapp, $settings->city, $settings->business_hours['sunday']['open'], $settings->business_hours['sunday']['close']]);
        $this->assertSame('https://www.instagram.com/jasmineskinclinic', $settings->social_links['instagram']);

        $doctor = Staff::query()->where('name', 'Dr. Waleed Aslam')->sole();
        $this->assertTrue($doctor->show_on_website);
        Storage::disk('public')->assertExists($doctor->image_path);

        // Old-site services without prices wait as drafts, off the website.
        $this->assertSame('draft', Service::query()->where('name', 'Eyebrow Threading')->value('status')->value);
        $menu = collect($this->getJson('/api/v1/public/services')->json('data'))->pluck('name');
        $this->assertNotContains('Eyebrow Threading', $menu);
        $this->assertNotContains('Threading', collect($this->getJson('/api/v1/public/categories')->json('data'))->pluck('name'));

        // Running it again adds nothing.
        $counts = [Staff::query()->count(), Service::query()->count()];
        $this->seed(JasmineClinicProfileSeeder::class);
        $this->assertSame($counts, [Staff::query()->count(), Service::query()->count()]);

        $public = $this->getJson('/api/v1/public/clinic')->json('data');
        $this->assertSame('https://www.tiktok.com/@jasmineskinclinic', $public['clinic']['social_links']['tiktok']);
        $this->assertSame(['Dr. Waleed Aslam'], array_column($public['team'], 'name'));
    }

    public function test_a_missing_photo_does_not_stop_the_rest(): void
    {
        Storage::fake('public');
        Http::fake(['jasmineskinclinic.com/*' => Http::response('not found', 404)]);

        $this->seed(JasmineClinicProfileSeeder::class);

        $this->assertNull(Staff::query()->where('name', 'Dr. Waleed Aslam')->value('image_path'));
        $this->assertSame('Depalpur', Setting::current()->city);
    }

    public function test_social_links_are_https_addresses_of_known_networks(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => UserRole::ClinicStaff->value, 'clinic_role' => 'admin', 'branch_id' => null]), ['*']);
        $base = ['name' => 'Jasmine Skin Clinic'];

        $this->putJson('/api/v1/clinic/settings', [...$base, 'social_links' => ['instagram' => 'javascript:alert(1)']])->assertStatus(422)->assertJsonValidationErrors('social_links.instagram');
        $this->putJson('/api/v1/clinic/settings', [...$base, 'social_links' => ['myspace' => 'https://myspace.com/x']])->assertStatus(422);
        $this->putJson('/api/v1/clinic/settings', [...$base, 'social_links' => ['instagram' => 'https://www.instagram.com/jasmineskinclinic', 'facebook' => null]])->assertOk();
        $this->assertSame('https://www.instagram.com/jasmineskinclinic', Setting::current()->social_links['instagram']);
    }
}
