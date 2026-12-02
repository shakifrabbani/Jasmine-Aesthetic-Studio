<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Clinic\GalleryItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** The clinic website's gallery: photos and videos uploaded, captioned, ordered and removed from the admin panel. */
class ClinicGalleryTest extends TestCase
{
    use RefreshDatabase;

    private const string API = '/api/v1/clinic/gallery';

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

    /** A file as a browser sends it: the server reads its bytes, not its name. */
    private function upload(string $name, string $bytes): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'gal');
        file_put_contents($path, $bytes);

        return new UploadedFile($path, $name, null, null, true);
    }

    private function photo(string $name = 'clinic.jpg'): UploadedFile
    {
        $image = imagecreatetruecolor(64, 48);
        ob_start();
        imagejpeg($image);

        return $this->upload($name, (string) ob_get_clean());
    }

    private function video(string $name = 'tour.mp4'): UploadedFile
    {
        // The start of a real MP4 file (its "ftyp" box), which is what the type is read from.
        return $this->upload($name, "\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom".str_repeat("\x00", 2048));
    }

    private function add(array $fields): array
    {
        return $this->post(self::API, $fields, ['Accept' => 'application/json'])->assertCreated()->json('data');
    }

    public function test_photos_and_videos_are_uploaded_and_shown_on_the_website_in_order(): void
    {
        $this->as('admin');
        $photo = $this->add(['title' => 'Our reception', 'media' => $this->photo()]);
        $video = $this->add(['title' => 'A HydraFacial', 'media' => $this->video(), 'poster' => $this->photo('still.jpg')]);

        $this->assertSame(['photo', 'video'], [$photo['kind'], $video['kind']]);
        $this->assertStringEndsWith('.webp', $photo['media_url']);
        $this->assertStringEndsWith('.mp4', $video['media_url']);
        $this->assertStringEndsWith('.webp', $video['poster_url']);
        $this->assertNull($photo['poster_url']);
        foreach (GalleryItem::query()->get() as $item) {
            Storage::disk('public')->assertExists(array_filter([$item->media_path, $item->poster_path]));
        }

        $this->postJson(self::API.'/reorder', ['uuids' => [$video['uuid'], $photo['uuid']]])->assertOk();
        $public = $this->getJson('/api/v1/public/clinic')->assertOk()->json('data.gallery');
        $this->assertSame([['video', 'A HydraFacial'], ['photo', 'Our reception']], array_map(fn ($g) => [$g['kind'], $g['title']], $public));
        $this->assertSame(['uuid', 'kind', 'title', 'media_url', 'poster_url'], array_keys($public[0]));
    }

    public function test_only_pictures_and_videos_of_a_sensible_size_are_taken(): void
    {
        $this->as('admin');

        $this->postJson(self::API, ['title' => 'Nothing'])->assertStatus(422)->assertJsonValidationErrors('media');
        $this->post(self::API, ['media' => $this->upload('menu.pdf', "%PDF-1.4\n%%EOF")], ['Accept' => 'application/json'])->assertStatus(422)->assertJsonValidationErrors('media');
        $this->post(self::API, ['media' => $this->upload('clip.mp4', '<?php echo 1;')], ['Accept' => 'application/json'])->assertStatus(422);
        $this->post(self::API, ['media' => UploadedFile::fake()->create('long.mp4', GalleryItem::MAX_VIDEO_KB + 1, 'video/mp4')], ['Accept' => 'application/json'])
            ->assertStatus(422)->assertJsonValidationErrors('media');
        // The still of a video is a picture, never a video.
        $this->post(self::API, ['media' => $this->video(), 'poster' => $this->video('still.mp4')], ['Accept' => 'application/json'])->assertStatus(422)->assertJsonValidationErrors('poster');

        $this->assertSame(0, GalleryItem::query()->count());
        $this->assertSame([], Storage::disk('public')->allFiles());
    }

    public function test_hidden_items_stay_off_the_website_and_a_caption_change_keeps_the_file(): void
    {
        $this->as('admin');
        $uuid = $this->add(['title' => 'Old', 'media' => $this->photo()])['uuid'];
        $path = GalleryItem::query()->sole()->media_path;

        $this->putJson(self::API."/{$uuid}", ['title' => 'New caption', 'show_on_website' => false])->assertOk()->assertJsonPath('data.title', 'New caption');
        $this->assertSame($path, GalleryItem::query()->sole()->media_path);
        $this->assertSame([], $this->getJson('/api/v1/public/clinic')->json('data.gallery'));

        $this->deleteJson(self::API."/{$uuid}")->assertOk();
        $this->assertSame(0, GalleryItem::query()->count());
    }

    public function test_replacing_a_video_with_a_photo_drops_its_still(): void
    {
        $this->as('admin');
        $uuid = $this->add(['media' => $this->video(), 'poster' => $this->photo('still.jpg')])['uuid'];

        $updated = $this->post(self::API."/{$uuid}", ['_method' => 'PUT', 'media' => $this->photo()], ['Accept' => 'application/json'])->assertOk()->json('data');

        $this->assertSame(['photo', null], [$updated['kind'], $updated['poster_url']]);
    }

    public function test_only_the_clinic_admin_runs_the_website_gallery(): void
    {
        $this->as('admin');
        $uuid = $this->add(['media' => $this->photo()])['uuid'];

        foreach (['receptionist', 'doctor', 'pharmacist'] as $role) {
            $this->as($role);
            $this->getJson(self::API)->assertStatus(403);
            $this->post(self::API, ['media' => $this->photo()], ['Accept' => 'application/json'])->assertStatus(403);
            $this->deleteJson(self::API."/{$uuid}")->assertStatus(403);
        }
        Sanctum::actingAs(User::factory()->branchAdmin($this->defaultBranch)->create(), ['*']);
        $this->getJson(self::API)->assertStatus(403);
        // The patients' before-and-after photos are another, private, list.
        $this->as('admin');
        $this->assertSame(0, $this->getJson('/api/v1/clinic/photos')->json('meta.total'));
    }
}
