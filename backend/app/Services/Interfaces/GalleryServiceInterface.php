<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Gallery;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;

interface GalleryServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function trashed(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): Gallery;

    public function create(array $data, UploadedFile $image, ?User $actor): Gallery;

    /**
     * @param  UploadedFile[]  $images
     * @return Collection<int, Gallery> one gallery item per uploaded file
     */
    public function createBatch(array $data, array $images, ?User $actor): Collection;

    public function update(string $uuid, array $data, ?UploadedFile $image, ?User $actor): Gallery;

    public function delete(string $uuid, ?User $actor): void;

    public function restore(string $uuid, ?User $actor): Gallery;

    /** @return string[] */
    public function categories(): array;

    /** @param  string[]  $orderedUuids */
    public function reorder(array $orderedUuids, ?User $actor): void;
}
