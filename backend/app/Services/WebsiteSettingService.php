<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\User;
use App\Models\WebsiteSetting;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use App\Services\Interfaces\WebsiteSettingServiceInterface;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;

final class WebsiteSettingService implements WebsiteSettingServiceInterface
{
    private const string IMAGE_DIRECTORY = 'website-settings';

    // A single row read on every page/screen of both the public website and
    // the desktop kiosk (settings, salon name, kiosk media, currency) —
    // caching it removes a DB round-trip from every one of those loads.
    // update() below is the only writer, so forgetting this one key there
    // is enough to keep it always fresh — no staleness window.
    private const string CACHE_KEY = 'public:website_settings';

    public function __construct(
        private readonly FileUploadServiceInterface $fileUpload,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function get(): WebsiteSetting
    {
        return Cache::remember(
            self::CACHE_KEY,
            now()->addMinutes(10),
            fn () => WebsiteSetting::query()->first() ?? WebsiteSetting::query()->create([]),
        );
    }

    public function update(array $data, ?UploadedFile $logo, ?UploadedFile $favicon, ?UploadedFile $kioskMedia, bool $clearKioskMedia, ?User $actor): WebsiteSetting
    {
        $settings = $this->get();

        if ($logo) {
            $this->fileUpload->delete($settings->logo_path);
            $data['logo_path'] = $this->fileUpload->uploadImage($logo, self::IMAGE_DIRECTORY);
        }

        if ($favicon) {
            $this->fileUpload->delete($settings->favicon_path);
            $data['favicon_path'] = $this->fileUpload->uploadImage($favicon, self::IMAGE_DIRECTORY, maxWidth: 512);
        }

        if ($kioskMedia) {
            $this->fileUpload->delete($settings->kiosk_media_path);

            $isVideo = str_starts_with($kioskMedia->getMimeType() ?? '', 'video/');
            // Video is transcoded to WebM/VP9 — Electron can't play an
            // as-uploaded H.264/AAC MP4 (see uploadVideo()'s docblock), so
            // whatever format the admin uploads has to be normalized before
            // the kiosk app ever tries to play it.
            $data['kiosk_media_path'] = $isVideo
                ? $this->fileUpload->uploadVideo($kioskMedia, self::IMAGE_DIRECTORY)
                : $this->fileUpload->uploadImage($kioskMedia, self::IMAGE_DIRECTORY);
            $data['kiosk_media_type'] = $isVideo ? 'video' : 'image';
        } elseif ($clearKioskMedia) {
            $this->fileUpload->delete($settings->kiosk_media_path);
            $data['kiosk_media_path'] = null;
            $data['kiosk_media_type'] = null;
        }

        $settings->update($data);
        $settings = $settings->fresh() ?? $settings;

        Cache::forget(self::CACHE_KEY);

        $this->activityLog->log($actor, 'website_settings.updated', 'Website settings were updated', $settings);

        return $settings;
    }
}
