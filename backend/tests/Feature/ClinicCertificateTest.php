<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Clinic\Certificate;
use App\Models\Clinic\Staff;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** The clinic's certificates: added, captioned, ordered and removed in the admin panel, shown on the website. */
class ClinicCertificateTest extends TestCase
{
    use RefreshDatabase;

    private const string API = '/api/v1/clinic/certificates';

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
    }

    private function as(string $role): User
    {
        $user = User::factory()->create(['role' => UserRole::ClinicStaff->value, 'clinic_role' => $role, 'branch_id' => null]);
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    private function scan(string $name = 'pmdc.jpg'): UploadedFile
    {
        $image = imagecreatetruecolor(40, 56);
        $path = tempnam(sys_get_temp_dir(), 'cert');
        imagejpeg($image, $path);

        return new UploadedFile($path, $name, 'image/jpeg', null, true);
    }

    private function add(string $title, array $over = []): array
    {
        return $this->post(self::API, ['title' => $title, 'image' => $this->scan(), ...$over], ['Accept' => 'application/json'])->assertCreated()->json('data');
    }

    public function test_the_admin_adds_a_captioned_certificate_and_the_website_shows_it(): void
    {
        $this->as('admin');
        $doctor = Staff::query()->create(['name' => 'Dr. Waleed Aslam', 'kind' => 'doctor', 'status' => 'active']);

        $saved = $this->add('PMDC Permanent Medical Registration', ['issuer' => 'Pakistan Medical & Dental Council', 'issued_year' => '2020', 'staff_uuid' => $doctor->uuid]);

        $this->assertSame(['PMDC Permanent Medical Registration', 'Dr. Waleed Aslam', 1], [$saved['title'], $saved['staff']['name'], $saved['display_order']]);
        Storage::disk('public')->assertExists(Certificate::query()->sole()->image_path);
        $this->assertStringEndsWith('.webp', Certificate::query()->sole()->image_path);

        $public = $this->getJson('/api/v1/public/clinic')->assertOk()->json('data.certificates');
        $this->assertSame([['PMDC Permanent Medical Registration', 'Pakistan Medical & Dental Council', '2020', 'Dr. Waleed Aslam']],
            array_map(fn ($c) => [$c['title'], $c['issuer'], $c['issued_year'], $c['doctor']], $public));
        $this->assertNotNull($public[0]['image_url']);
    }

    public function test_a_certificate_needs_a_picture_and_a_caption(): void
    {
        $this->as('admin');

        $this->postJson(self::API, ['title' => 'No picture'])->assertStatus(422)->assertJsonValidationErrors('image');
        $this->post(self::API, ['image' => $this->scan()], ['Accept' => 'application/json'])->assertStatus(422)->assertJsonValidationErrors('title');
        $this->post(self::API, ['title' => 'A PDF', 'image' => UploadedFile::fake()->create('cert.pdf', 10, 'application/pdf')], ['Accept' => 'application/json'])->assertStatus(422);
        $this->assertSame(0, Certificate::query()->count());
    }

    public function test_the_order_is_set_by_hand_and_kept_on_the_website(): void
    {
        $this->as('admin');
        $a = $this->add('PMDC registration')['uuid'];
        $b = $this->add('CMH Okara training')['uuid'];
        $c = $this->add('AAPP CPD')['uuid'];

        $this->postJson(self::API.'/reorder', ['uuids' => [$c, $a, $b]])->assertOk()->assertJsonPath('data.0.title', 'AAPP CPD');

        $this->assertSame(['AAPP CPD', 'PMDC registration', 'CMH Okara training'], array_column($this->getJson('/api/v1/public/clinic')->json('data.certificates'), 'title'));
        $this->assertSame(['AAPP CPD', 'PMDC registration', 'CMH Okara training'], array_column($this->getJson(self::API)->json('data'), 'title'));

        // A list with a missing or unknown certificate changes nothing.
        $this->postJson(self::API.'/reorder', ['uuids' => [$a, '00000000-0000-4000-8000-000000000000']])->assertStatus(422);
        $this->postJson(self::API.'/reorder', ['uuids' => [$a, $a]])->assertStatus(422);
        $this->assertSame(1, Certificate::query()->where('uuid', $c)->value('display_order'));
    }

    public function test_editing_hiding_and_deleting(): void
    {
        $this->as('admin');
        $uuid = $this->add('Old caption')['uuid'];
        $path = Certificate::query()->sole()->image_path;

        // A new caption keeps the picture; hidden ones leave the website.
        $this->putJson(self::API."/{$uuid}", ['title' => 'New caption', 'show_on_website' => false])->assertOk()->assertJsonPath('data.title', 'New caption');
        $this->assertSame($path, Certificate::query()->sole()->image_path);
        $this->assertSame([], $this->getJson('/api/v1/public/clinic')->json('data.certificates'));

        $this->deleteJson(self::API."/{$uuid}")->assertOk();
        $this->assertSame(0, Certificate::query()->count());
    }

    public function test_only_those_who_manage_the_team_may_change_certificates(): void
    {
        $this->as('admin');
        $uuid = $this->add('PMDC registration')['uuid'];

        $this->as('receptionist');
        $this->getJson(self::API)->assertOk();
        $this->post(self::API, ['title' => 'X', 'image' => $this->scan()], ['Accept' => 'application/json'])->assertStatus(403);
        $this->postJson(self::API.'/reorder', ['uuids' => [$uuid]])->assertStatus(403);
        $this->deleteJson(self::API."/{$uuid}")->assertStatus(403);

        Sanctum::actingAs(User::factory()->branchAdmin($this->defaultBranch)->create(), ['*']);
        $this->getJson(self::API)->assertStatus(403);
    }
}
