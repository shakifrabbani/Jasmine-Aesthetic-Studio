<?php

declare(strict_types=1);

namespace App\Services;

use App\Services\Interfaces\FileUploadServiceInterface;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\ImageManager;
use RuntimeException;

/**
 * Every image the API accepts (staff photos, service/gallery/offer images,
 * blog featured images, ...) goes through uploadImage() — decoded,
 * downscaled if oversized, and re-encoded to WebP, so upload size and
 * format are consistent regardless of what a client sent (a 12MB phone-
 * camera JPEG comes out a small, web-ready .webp). Validate that the input
 * is actually an image (see StoreXxxRequest rules) before calling this.
 */
final class FileUploadService implements FileUploadServiceInterface
{
    private readonly ImageManager $manager;

    public function __construct()
    {
        $this->manager = new ImageManager(new Driver);
    }

    public function uploadImage(
        UploadedFile $file,
        string $directory,
        int $maxWidth = 1920,
        int $quality = 80,
        string $disk = 'public',
    ): string {
        $image = $this->manager->decode($file->getRealPath());

        if ($image->width() > $maxWidth) {
            $image->scaleDown(width: $maxWidth);
        }

        $encoded = $image->encodeUsingMediaType('image/webp', quality: $quality);

        $path = trim($directory, '/').'/'.Str::uuid()->toString().'.webp';

        Storage::disk($disk)->put($path, (string) $encoded);

        return $path;
    }

    public function uploadMultipleImages(
        array $files,
        string $directory,
        int $maxWidth = 1920,
        int $quality = 80,
        string $disk = 'public',
    ): array {
        return array_map(
            fn (UploadedFile $file): string => $this->uploadImage($file, $directory, $maxWidth, $quality, $disk),
            $files,
        );
    }

    public function uploadFile(UploadedFile $file, string $directory, string $disk = 'public'): string
    {
        // Named for what the file is, never for what it was called: a PDF
        // uploaded as "receipt.html" must not be served back as a web page.
        $filename = Str::uuid()->toString().'.'.($file->guessExtension() ?: 'bin');

        $path = $file->storeAs(trim($directory, '/'), $filename, $disk);

        if ($path === false) {
            throw new RuntimeException("Failed to store uploaded file to disk [{$disk}].");
        }

        return $path;
    }

    public function uploadVideo(UploadedFile $file, string $directory, string $disk = 'public'): string
    {
        // Transcoding a typical kiosk clip comfortably exceeds PHP's default
        // 30s max_execution_time — this request is expected to run long, so
        // raise the ceiling to match the Process timeout below rather than
        // letting PHP kill it partway through.
        set_time_limit(180);

        $directory = trim($directory, '/');
        Storage::disk($disk)->makeDirectory($directory);

        $path = $directory.'/'.Str::uuid()->toString().'.webm';
        $destination = Storage::disk($disk)->path($path);
        $ffmpeg = config('services.ffmpeg.path', 'ffmpeg');

        $result = Process::timeout(180)->run([
            $ffmpeg, '-y',
            '-i', $file->getRealPath(),
            // cpu-used 4 trades a bit of compression efficiency for
            // meaningfully faster encoding — this runs synchronously inside
            // an admin's upload request, not a background job, so encode
            // time directly extends how long they wait.
            '-c:v', 'libvpx-vp9', '-b:v', '1M', '-crf', '32', '-deadline', 'good', '-cpu-used', '4',
            '-c:a', 'libopus', '-b:a', '96k',
            $destination,
        ]);

        if ($result->failed()) {
            throw new RuntimeException("Video transcoding failed (is ffmpeg installed? see config('services.ffmpeg.path')): {$result->errorOutput()}");
        }

        return $path;
    }

    public function delete(?string $path, string $disk = 'public'): bool
    {
        if (! $path) {
            return true;
        }

        return Storage::disk($disk)->delete($path);
    }

    public function getImageDimensions(UploadedFile $file): array
    {
        $image = $this->manager->decode($file->getRealPath());

        return ['width' => $image->width(), 'height' => $image->height()];
    }
}
