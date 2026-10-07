<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\SeoSetting;
use App\Models\User;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use App\Services\Interfaces\SeoSettingServiceInterface;
use Illuminate\Http\UploadedFile;

final class SeoSettingService implements SeoSettingServiceInterface
{
    private const string IMAGE_DIRECTORY = 'seo';

    public function __construct(
        private readonly FileUploadServiceInterface $fileUpload,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function get(): SeoSetting
    {
        return SeoSetting::query()->first() ?? SeoSetting::query()->create([]);
    }

    public function update(array $data, ?UploadedFile $ogImage, ?UploadedFile $favicon, ?User $actor): SeoSetting
    {
        $seo = $this->get();

        if ($ogImage) {
            $this->fileUpload->delete($seo->og_image_path);
            $data['og_image_path'] = $this->fileUpload->uploadImage($ogImage, self::IMAGE_DIRECTORY);
        }

        if ($favicon) {
            $this->fileUpload->delete($seo->favicon_path);
            $data['favicon_path'] = $this->fileUpload->uploadImage($favicon, self::IMAGE_DIRECTORY, maxWidth: 512);
        }

        $seo->update($data);
        $seo = $seo->fresh() ?? $seo;

        $this->activityLog->log($actor, 'seo_settings.updated', 'Global SEO settings were updated', $seo);

        return $seo;
    }
}
