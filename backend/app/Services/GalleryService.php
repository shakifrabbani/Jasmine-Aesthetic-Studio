<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\GalleryCategory;
use App\Models\Gallery;
use App\Models\User;
use App\Repositories\Interfaces\GalleryRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use App\Services\Interfaces\GalleryServiceInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Collection as SupportCollection;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class GalleryService implements GalleryServiceInterface
{
    private const string IMAGE_DIRECTORY = 'gallery';

    public function __construct(
        private readonly GalleryRepositoryInterface $repository,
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

    public function find(string $uuid): Gallery
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Gallery::class, [$uuid]);
    }

    public function create(array $data, UploadedFile $image, ?User $actor): Gallery
    {
        $data['display_order'] ??= $this->repository->nextDisplayOrder();
        $data['image_path'] = $this->fileUpload->uploadImage($image, self::IMAGE_DIRECTORY);

        /** @var Gallery $gallery */
        $gallery = $this->repository->create(Arr::except($data, ['image']));

        $this->activityLog->log($actor, 'gallery.created', "New photo \"{$gallery->title}\" added to the gallery", $gallery);

        return $gallery;
    }

    /**
     * Bulk upload deliberately doesn't ask for a title per file — an admin
     * dropping in 15 photos at once shouldn't have to type 15 titles just to
     * get them into the gallery. Each file's original filename (stripped of
     * its extension and turned into Title Case) seeds the title instead;
     * individual items can be renamed afterwards via the regular update()
     * above. category/status/is_featured are shared across the whole batch.
     */
    public function createBatch(array $data, array $images, ?User $actor): Collection
    {
        $shared = Arr::only($data, ['category', 'status', 'is_featured']);
        $nextOrder = $this->repository->nextDisplayOrder();

        $created = DB::transaction(function () use ($shared, $images, $nextOrder) {
            $items = SupportCollection::make($images)->values()->map(function (UploadedFile $image, int $index) use ($shared, $nextOrder) {
                $path = $this->fileUpload->uploadImage($image, self::IMAGE_DIRECTORY);

                /** @var Gallery */
                return $this->repository->create([
                    ...$shared,
                    'title' => $this->titleFromFilename($image),
                    'image_path' => $path,
                    'display_order' => $nextOrder + $index,
                ]);
            });

            return new Collection($items->all());
        });

        $count = $created->count();
        $this->activityLog->log($actor, 'gallery.bulk_uploaded', "{$count} photo(s) uploaded to the gallery");

        return $created;
    }

    public function update(string $uuid, array $data, ?UploadedFile $image, ?User $actor): Gallery
    {
        $existing = $this->find($uuid);

        if ($image) {
            $this->fileUpload->delete($existing->image_path);
            $data['image_path'] = $this->fileUpload->uploadImage($image, self::IMAGE_DIRECTORY);
        }

        $gallery = $this->repository->updateByUuid($uuid, Arr::except($data, ['image']));

        $this->activityLog->log($actor, 'gallery.updated', "Photo \"{$gallery->title}\" was updated", $gallery);

        return $gallery;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $gallery = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'gallery.deleted', "Photo \"{$gallery->title}\" was deleted", $gallery);
    }

    public function restore(string $uuid, ?User $actor): Gallery
    {
        $this->repository->restoreByUuid($uuid);
        $gallery = $this->find($uuid);

        $this->activityLog->log($actor, 'gallery.restored', "Photo \"{$gallery->title}\" was restored", $gallery);

        return $gallery;
    }

    public function categories(): array
    {
        // The fixed list this module introduced, not "whatever's currently
        // in use" — the filter/create dropdowns should always offer all 8,
        // regardless of which ones happen to have photos right now.
        return GalleryCategory::values();
    }

    public function reorder(array $orderedUuids, ?User $actor): void
    {
        $this->repository->reorder($orderedUuids);

        $this->activityLog->log($actor, 'gallery.reordered', 'Gallery photos were reordered');
    }

    private function titleFromFilename(UploadedFile $image): string
    {
        $name = pathinfo($image->getClientOriginalName(), PATHINFO_FILENAME);

        return Str::of($name)->replace(['-', '_'], ' ')->squish()->title()->toString() ?: 'Untitled';
    }
}
