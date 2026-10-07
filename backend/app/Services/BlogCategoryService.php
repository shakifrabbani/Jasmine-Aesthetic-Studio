<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\BlogCategory;
use App\Models\User;
use App\Repositories\Interfaces\BlogCategoryRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\BlogCategoryServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Str;

final class BlogCategoryService implements BlogCategoryServiceInterface
{
    private const string IMAGE_DIRECTORY = 'blog/categories';

    public function __construct(
        private readonly BlogCategoryRepositoryInterface $repository,
        private readonly FileUploadServiceInterface $fileUpload,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function list(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginate($perPage);
    }

    public function trashed(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginateTrashed($perPage);
    }

    public function find(string $uuid): BlogCategory
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(BlogCategory::class, [$uuid]);
    }

    public function create(array $data, ?UploadedFile $image, ?User $actor): BlogCategory
    {
        $data['slug'] = $this->resolveSlug($data['name'], $data['slug'] ?? null);

        if ($image) {
            $data['image_path'] = $this->fileUpload->uploadImage($image, self::IMAGE_DIRECTORY);
        }

        /** @var BlogCategory $category */
        $category = $this->repository->create(Arr::except($data, ['image']));

        $this->activityLog->log($actor, 'blog_category.created', "New blog category \"{$category->name}\" added", $category);

        return $category;
    }

    public function update(string $uuid, array $data, ?UploadedFile $image, ?User $actor): BlogCategory
    {
        $existing = $this->find($uuid);

        $data['slug'] = $data['slug']
            ?? ($data['name'] !== $existing->name ? $this->resolveSlug($data['name'], null, $uuid) : $existing->slug);

        if ($image) {
            $this->fileUpload->delete($existing->image_path);
            $data['image_path'] = $this->fileUpload->uploadImage($image, self::IMAGE_DIRECTORY);
        }

        $category = $this->repository->updateByUuid($uuid, Arr::except($data, ['image']));

        $this->activityLog->log($actor, 'blog_category.updated', "Blog category \"{$category->name}\" was updated", $category);

        return $category;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $category = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'blog_category.deleted', "Blog category \"{$category->name}\" was deleted", $category);
    }

    public function restore(string $uuid, ?User $actor): BlogCategory
    {
        $this->repository->restoreByUuid($uuid);
        $category = $this->find($uuid);

        $this->activityLog->log($actor, 'blog_category.restored', "Blog category \"{$category->name}\" was restored", $category);

        return $category;
    }

    private function resolveSlug(string $name, ?string $provided, ?string $exceptUuid = null): string
    {
        if ($provided) {
            return $provided;
        }

        $base = Str::slug($name);
        $slug = $base;
        $suffix = 1;

        while ($this->repository->slugExists($slug, $exceptUuid)) {
            $suffix++;
            $slug = "{$base}-{$suffix}";
        }

        return $slug;
    }
}
