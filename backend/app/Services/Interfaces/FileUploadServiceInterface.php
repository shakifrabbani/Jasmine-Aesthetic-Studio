<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use Illuminate\Http\UploadedFile;

interface FileUploadServiceInterface
{
    /**
     * Store an image, compressed and re-encoded to WebP. Returns the path
     * (relative to the given disk) to save on the model.
     *
     * @param  int  $maxWidth  images wider than this are downscaled, aspect ratio preserved
     * @param  int  $quality  0-100 WebP encode quality
     */
    public function uploadImage(
        UploadedFile $file,
        string $directory,
        int $maxWidth = 1920,
        int $quality = 80,
        string $disk = 'public',
    ): string;

    /** @return string[] paths, in the same order as $files */
    public function uploadMultipleImages(
        array $files,
        string $directory,
        int $maxWidth = 1920,
        int $quality = 80,
        string $disk = 'public',
    ): array;

    /** Non-image files (documents, etc.) — stored as-is, no compression. */
    public function uploadFile(UploadedFile $file, string $directory, string $disk = 'public'): string;

    /**
     * Transcodes to WebM (VP9 + Opus) before storing — Electron/Chromium
     * can't play H.264/AAC MP4 without a proprietary codec build, so any
     * video meant to play in-app (currently: kiosk display media) must go
     * through here rather than uploadFile(). Throws if ffmpeg isn't
     * available or the transcode fails — see config('services.ffmpeg.path').
     */
    public function uploadVideo(UploadedFile $file, string $directory, string $disk = 'public'): string;

    /** No-op (and safe to call) when $path is null/empty — callers don't need to guard every delete. */
    public function delete(?string $path, string $disk = 'public'): bool;

    /**
     * Read-only — decodes the file just to report its dimensions, without
     * re-encoding or storing anything. Used by the Media Library, which
     * (unlike every other module) preserves the uploaded file's original
     * format rather than converting to WebP, so dimensions need to be
     * captured separately from the upload/compress step.
     *
     * @return array{width: int, height: int}
     */
    public function getImageDimensions(UploadedFile $file): array;
}
