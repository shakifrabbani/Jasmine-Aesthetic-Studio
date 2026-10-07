<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Category;
use App\Models\User;
use App\Repositories\Interfaces\CategoryRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\CategoryServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Str;

final class CategoryService implements CategoryServiceInterface
{
    private const string IMAGE_DIRECTORY = 'categories';

    public function __construct(
        private readonly CategoryRepositoryInterface $repository,
        private readonly FileUploadServiceInterface $fileUpload,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function list(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginate($perPage);
    }

    public function find(string $uuid): Category
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Category::class, [$uuid]);
    }

    public function create(array $data, ?UploadedFile $image, ?User $actor): Category
    {
        $data['slug'] = $this->resolveSlug($data['name'], $data['slug'] ?? null);

        if ($image) {
            $data['image_path'] = $this->fileUpload->uploadImage($image, self::IMAGE_DIRECTORY);
        }

        /** @var Category $category */
        $category = $this->repository->create(Arr::except($data, ['image']));

        $this->activityLog->log($actor, 'category.created', "New category \"{$category->name}\" added", $category);

        return $category;
    }

    public function update(string $uuid, array $data, ?UploadedFile $image, ?User $actor): Category
    {
        $existing = $this->find($uuid);

        $data['slug'] = $data['slug']
            ?? ($data['name'] !== $existing->name ? $this->resolveSlug($data['name'], null, $uuid) : $existing->slug);

        if ($image) {
            $this->fileUpload->delete($existing->image_path);
            $data['image_path'] = $this->fileUpload->uploadImage($image, self::IMAGE_DIRECTORY);
        }

        $category = $this->repository->updateByUuid($uuid, Arr::except($data, ['image']));

        $this->activityLog->log($actor, 'category.updated', "Category \"{$category->name}\" was updated", $category);

        return $category;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $category = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'category.deleted', "Category \"{$category->name}\" was deleted", $category);
    }

    public function bulkDelete(array $uuids, ?User $actor): int
    {
        $count = $this->repository->bulkDeleteByUuids($uuids);

        $this->activityLog->log($actor, 'category.bulk_deleted', "{$count} categorie(s) deleted in bulk");

        return $count;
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
