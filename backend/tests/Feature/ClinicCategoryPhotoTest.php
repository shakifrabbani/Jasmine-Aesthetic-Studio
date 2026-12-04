<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Clinic\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** A clinic treatment category's picture: added in the admin panel, shown on the category's tile at the till. */
class ClinicCategoryPhotoTest extends TestCase
{
    use RefreshDatabase;

    private const string API = '/api/v1/clinic';

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Sanctum::actingAs(User::factory()->create(['role' => UserRole::ClinicStaff->value, 'clinic_role' => 'admin', 'branch_id' => null]), ['*']);
    }

    private function photo(): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'cat');
        imagejpeg(imagecreatetruecolor(60, 60), $path);

        return new UploadedFile($path, 'laser.jpg', 'image/jpeg', null, true);
    }

    public function test_a_category_gets_a_photo_and_the_till_sees_it(): void
    {
        $saved = $this->post(self::API.'/categories', ['name' => 'Laser Treatments', 'status' => 'active', 'image' => $this->photo()], ['Accept' => 'application/json'])
            ->assertCreated()->json('data');

        $path = Category::query()->sole()->image_path;
        Storage::disk('public')->assertExists($path);
        $this->assertStringStartsWith('clinic/categories/', $path);
        $this->assertNotNull($saved['image_url']);

        // The till builds its category tiles from the picker list.
        $listed = $this->getJson(self::API.'/lookup/categories')->assertOk()->json('data.0');
        $this->assertSame(['Laser Treatments', $saved['image_url']], [$listed['name'], $listed['image_url']]);
    }

    public function test_a_category_without_a_photo_still_saves_and_a_new_photo_replaces_the_old(): void
    {
        $uuid = $this->postJson(self::API.'/categories', ['name' => 'Facials', 'status' => 'active'])->assertCreated()->json('data.uuid');
        $this->assertNull($this->getJson(self::API.'/lookup/categories')->json('data.0.image_url'));

        $this->post(self::API."/categories/{$uuid}", ['_method' => 'PUT', 'name' => 'Facials', 'status' => 'active', 'image' => $this->photo()], ['Accept' => 'application/json'])->assertOk();
        $first = Category::query()->sole()->image_path;
        $this->post(self::API."/categories/{$uuid}", ['_method' => 'PUT', 'name' => 'Facials', 'status' => 'active', 'image' => $this->photo()], ['Accept' => 'application/json'])->assertOk();

        Storage::disk('public')->assertMissing($first);
        Storage::disk('public')->assertExists(Category::query()->sole()->image_path);
    }

    public function test_only_pictures_are_taken(): void
    {
        $this->post(self::API.'/categories', ['name' => 'Peels', 'status' => 'active', 'image' => UploadedFile::fake()->create('menu.pdf', 10, 'application/pdf')], ['Accept' => 'application/json'])
            ->assertStatus(422)->assertJsonValidationErrors('image');
        $this->assertSame(0, Category::query()->count());
    }
}
