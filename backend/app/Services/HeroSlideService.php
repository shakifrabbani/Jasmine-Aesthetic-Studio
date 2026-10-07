<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\HeroSlide;
use App\Models\User;
use App\Repositories\Interfaces\HeroSlideRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use App\Services\Interfaces\HeroSlideServiceInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;

final class HeroSlideService implements HeroSlideServiceInterface
{
    private const string IMAGE_DIRECTORY = 'hero-slides';

    public function __construct(
        private readonly HeroSlideRepositoryInterface $repository,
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

    public function find(string $uuid): HeroSlide
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(HeroSlide::class, [$uuid]);
    }

    public function create(array $data, ?UploadedFile $heroImage, ?UploadedFile $backgroundImage, ?User $actor): HeroSlide
    {
        $data['display_order'] ??= $this->repository->nextDisplayOrder();

        if ($heroImage) {
            $data['hero_image_path'] = $this->fileUpload->uploadImage($heroImage, self::IMAGE_DIRECTORY);
        }

        if ($backgroundImage) {
            $data['background_image_path'] = $this->fileUpload->uploadImage($backgroundImage, self::IMAGE_DIRECTORY);
        }

        /** @var HeroSlide $slide */
        $slide = $this->repository->create($data);

        $this->activityLog->log($actor, 'hero_slide.created', "New hero slide \"{$slide->heading}\" added", $slide);

        return $slide;
    }

    public function update(string $uuid, array $data, ?UploadedFile $heroImage, ?UploadedFile $backgroundImage, ?User $actor): HeroSlide
    {
        $existing = $this->find($uuid);

        if ($heroImage) {
            $this->fileUpload->delete($existing->hero_image_path);
            $data['hero_image_path'] = $this->fileUpload->uploadImage($heroImage, self::IMAGE_DIRECTORY);
        }

        if ($backgroundImage) {
            $this->fileUpload->delete($existing->background_image_path);
            $data['background_image_path'] = $this->fileUpload->uploadImage($backgroundImage, self::IMAGE_DIRECTORY);
        }

        $slide = $this->repository->updateByUuid($uuid, $data);

        $this->activityLog->log($actor, 'hero_slide.updated', "Hero slide \"{$slide->heading}\" was updated", $slide);

        return $slide;
    }

    public function updateStatus(string $uuid, string $status, ?User $actor): HeroSlide
    {
        $slide = $this->repository->updateByUuid($uuid, ['status' => $status]);

        $this->activityLog->log($actor, 'hero_slide.'.$status, "Hero slide {$status}", $slide);

        return $slide;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $slide = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'hero_slide.deleted', "Hero slide \"{$slide->heading}\" was deleted", $slide);
    }

    public function restore(string $uuid, ?User $actor): HeroSlide
    {
        $this->repository->restoreByUuid($uuid);
        $slide = $this->find($uuid);

        $this->activityLog->log($actor, 'hero_slide.restored', "Hero slide \"{$slide->heading}\" was restored", $slide);

        return $slide;
    }

    public function reorder(array $orderedUuids, ?User $actor): void
    {
        $this->repository->reorder($orderedUuids);

        $this->activityLog->log($actor, 'hero_slide.reordered', 'Hero slides were reordered');
    }

    public function activeOrdered(): Collection
    {
        return $this->repository->activeOrdered();
    }
}
