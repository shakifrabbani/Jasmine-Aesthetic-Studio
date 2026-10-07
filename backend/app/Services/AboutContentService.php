<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\AboutContent;
use App\Models\User;
use App\Services\Interfaces\AboutContentServiceInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;

final class AboutContentService implements AboutContentServiceInterface
{
    private const string IMAGE_DIRECTORY = 'about';

    public function __construct(
        private readonly FileUploadServiceInterface $fileUpload,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function get(): AboutContent
    {
        return AboutContent::query()->first() ?? AboutContent::query()->create([]);
    }

    public function update(array $data, array $newImages, array $removeImages, ?User $actor): AboutContent
    {
        $about = $this->get();
        $existingImages = $about->images ?? [];

        $remaining = array_values(array_diff($existingImages, $removeImages));

        foreach (array_intersect($existingImages, $removeImages) as $path) {
            $this->fileUpload->delete($path);
        }

        if ($newImages !== []) {
            $uploaded = $this->fileUpload->uploadMultipleImages($newImages, self::IMAGE_DIRECTORY);
            $remaining = [...$remaining, ...$uploaded];
        }

        $data['images'] = $remaining;

        $about->update($data);
        $about = $about->fresh() ?? $about;

        $this->activityLog->log($actor, 'about_content.updated', 'About section content was updated', $about);

        return $about;
    }
}
