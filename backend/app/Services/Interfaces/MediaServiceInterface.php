<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Media;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;

interface MediaServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function trashed(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): Media;

    public function upload(UploadedFile $file, ?string $folderUuid, ?User $actor): Media;

    /**
     * @param  UploadedFile[]  $files
     * @return Collection<int, Media>
     */
    public function uploadMultiple(array $files, ?string $folderUuid, ?User $actor): Collection;

    /** Rename and/or move to a different folder — the file on disk is untouched either way. */
    public function update(string $uuid, array $data, ?User $actor): Media;

    public function delete(string $uuid, ?User $actor): void;

    public function restore(string $uuid, ?User $actor): Media;
}
