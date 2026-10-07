<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\PageSeo;
use App\Models\User;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use App\Services\Interfaces\PageSeoServiceInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;

final class PageSeoService implements PageSeoServiceInterface
{
    private const string IMAGE_DIRECTORY = 'seo';

    public function __construct(
        private readonly FileUploadServiceInterface $fileUpload,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function all(): Collection
    {
        return PageSeo::query()->orderBy('page_key')->get();
    }

    public function find(string $pageKey): PageSeo
    {
        return PageSeo::query()->where('page_key', $pageKey)->first()
            ?? throw (new ModelNotFoundException)->setModel(PageSeo::class, [$pageKey]);
    }

    public function update(string $pageKey, array $data, ?UploadedFile $ogImage, ?User $actor): PageSeo
    {
        $page = $this->find($pageKey);

        if ($ogImage) {
            $this->fileUpload->delete($page->og_image_path);
            $data['og_image_path'] = $this->fileUpload->uploadImage($ogImage, self::IMAGE_DIRECTORY);
        }

        $page->update($data);
        $page = $page->fresh() ?? $page;

        $this->activityLog->log($actor, 'page_seo.updated', "SEO for page \"{$pageKey}\" was updated", $page);

        return $page;
    }
}
