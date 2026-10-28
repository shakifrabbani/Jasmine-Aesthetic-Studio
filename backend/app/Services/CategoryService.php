<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Category;
use App\Models\Service;
use App\Models\Staff;
use App\Models\User;
use App\Repositories\Interfaces\CategoryRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\CategoryServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Categories are the one list every menu follows: each service is linked to
 * one (services.category_id) and carries its name. So a rename here renames
 * it on every service — and on the staff who specialise in it — and a
 * category still holding services can't be deleted out from under them.
 */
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
        $data['display_order'] ??= Category::nextDisplayOrder();

        if ($image) {
            $data['image_path'] = $this->fileUpload->uploadImage($image, self::IMAGE_DIRECTORY);
        }

        $category = DB::transaction(function () use ($data): Category {
            /** @var Category $category */
            $category = $this->repository->create(Arr::except($data, ['image']));
            $this->keepOnlyPriceEditable($category, $data);

            return $category;
        });

        PublicContentService::forgetServicesCache();
        $this->activityLog->log($actor, 'category.created', "New category \"{$category->name}\" added", $category);

        return $category;
    }

    public function update(string $uuid, array $data, ?UploadedFile $image, ?User $actor): Category
    {
        $existing = $this->find($uuid);

        $data['slug'] = $data['slug']
            ?? ($data['name'] !== $existing->name ? $this->resolveSlug($data['name'], null, $uuid) : $existing->slug);

        if (($data['display_order'] ?? null) === null) {
            unset($data['display_order']);
        }

        if ($image) {
            $this->fileUpload->delete($existing->image_path);
            $data['image_path'] = $this->fileUpload->uploadImage($image, self::IMAGE_DIRECTORY);
        }

        $category = DB::transaction(function () use ($uuid, $data, $existing): Category {
            $category = $this->repository->updateByUuid($uuid, Arr::except($data, ['image']));
            $this->keepOnlyPriceEditable($category, $data);

            if ($category->name !== $existing->name) {
                Service::query()->withTrashed()->where('category_id', $category->id)->update(['category' => $category->name]);
                // Every branch's staff, deleted ones included — not just the branch in context.
                Staff::query()->withoutGlobalScopes()->where('specialization', $existing->name)->update(['specialization' => $category->name]);
            }

            return $category;
        });

        // Its name and status decide what the menus show under it.
        PublicContentService::forgetServicesCache();
        $this->activityLog->log($actor, 'category.updated', "Category \"{$category->name}\" was updated", $category);

        return $category;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $category = $this->find($uuid);
        $this->assertNotInUse([$category->id]);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'category.deleted', "Category \"{$category->name}\" was deleted", $category);
    }

    public function bulkDelete(array $uuids, ?User $actor): int
    {
        $this->assertNotInUse(Category::query()->whereIn('uuid', $uuids)->pluck('id')->all());

        $count = $this->repository->bulkDeleteByUuids($uuids);

        $this->activityLog->log($actor, 'category.bulk_deleted', "{$count} categorie(s) deleted in bulk");

        return $count;
    }

    public function bulkUpdateStatus(array $uuids, string $status, ?User $actor): int
    {
        $count = $this->repository->bulkUpdateStatusByUuids($uuids, $status);

        // A category's status decides whether it, and its services, are on the website and the till.
        PublicContentService::forgetServicesCache();
        $this->activityLog->log($actor, 'category.bulk_status_updated', "{$count} categorie(s) marked as {$status} in bulk");

        return $count;
    }

    /**
     * Deleting a category its services still sit under would drop them off
     * every menu with no category to show them in — the admin moves or
     * deletes them first.
     *
     * @param  int[]  $ids
     */
    private function assertNotInUse(array $ids): void
    {
        $inUse = Category::query()->whereIn('id', $ids)->whereHas('services')->withCount('services')->orderBy('name')->get();

        if ($inUse->isEmpty()) {
            return;
        }

        $list = $inUse->map(fn (Category $category): string => "\"{$category->name}\" ({$category->services_count} service".($category->services_count === 1 ? '' : 's').')')->implode(', ');

        throw ValidationException::withMessages([
            'category' => "Move or delete the services in {$list} first — a category can't be deleted while services are in it.",
        ]);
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

    /**
     * Only one category is ever open-priced at the till: opening this one
     * closes whichever had it before (the admin form says so up front).
     */
    private function keepOnlyPriceEditable(Category $category, array $data): void
    {
        if (filter_var($data['pos_price_editable'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
            Category::query()->whereKeyNot($category->getKey())->where('pos_price_editable', true)->update(['pos_price_editable' => false]);
        }
    }
}
