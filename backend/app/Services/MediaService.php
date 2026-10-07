<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Media;
use App\Models\MediaFolder;
use App\Models\User;
use App\Repositories\Interfaces\MediaRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use App\Services\Interfaces\MediaServiceInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection as SupportCollection;

final class MediaService implements MediaServiceInterface
{
    private const string DIRECTORY = 'media-library';

    public function __construct(
        private readonly MediaRepositoryInterface $repository,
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

    public function find(string $uuid): Media
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Media::class, [$uuid]);
    }

    public function upload(UploadedFile $file, ?string $folderUuid, ?User $actor): Media
    {
        $media = $this->store($file, $folderUuid, $actor);

        $this->activityLog->log($actor, 'media.uploaded', "New media \"{$media->name}\" uploaded", $media);

        return $media;
    }

    public function uploadMultiple(array $files, ?string $folderUuid, ?User $actor): Collection
    {
        $folderId = $this->resolveFolderId($folderUuid);

        $created = SupportCollection::make($files)->map(
            fn (UploadedFile $file) => $this->store($file, $folderUuid, $actor, $folderId),
        );

        $this->activityLog->log($actor, 'media.bulk_uploaded', "{$created->count()} media file(s) uploaded");

        return new Collection($created->all());
    }

    public function update(string $uuid, array $data, ?User $actor): Media
    {
        if (array_key_exists('folder_uuid', $data)) {
            $data['folder_id'] = $this->resolveFolderId($data['folder_uuid']);
            unset($data['folder_uuid']);
        }

        $media = $this->repository->updateByUuid($uuid, $data);

        $this->activityLog->log($actor, 'media.renamed', "Media renamed to \"{$media->name}\"", $media);

        return $media;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $media = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'media.deleted', "Media \"{$media->name}\" was deleted", $media);
    }

    public function restore(string $uuid, ?User $actor): Media
    {
        $this->repository->restoreByUuid($uuid);
        $media = $this->find($uuid);

        $this->activityLog->log($actor, 'media.restored', "Media \"{$media->name}\" was restored", $media);

        return $media;
    }

    private function store(UploadedFile $file, ?string $folderUuid, ?User $actor, ?int $resolvedFolderId = null): Media
    {
        $path = $this->fileUpload->uploadFile($file, self::DIRECTORY);
        $dimensions = $this->fileUpload->getImageDimensions($file);
        $originalName = $file->getClientOriginalName();

        /** @var Media */
        return $this->repository->create([
            'folder_id' => $resolvedFolderId ?? $this->resolveFolderId($folderUuid),
            'name' => pathinfo($originalName, PATHINFO_FILENAME),
            'original_filename' => $originalName,
            'path' => $path,
            'disk' => 'public',
            'mime_type' => $file->getMimeType() ?? $file->getClientMimeType(),
            'extension' => strtolower($file->getClientOriginalExtension()),
            'size' => $file->getSize(),
            'width' => $dimensions['width'],
            'height' => $dimensions['height'],
            'uploaded_by' => $actor?->id,
        ]);
    }

    private function resolveFolderId(?string $folderUuid): ?int
    {
        if (! $folderUuid) {
            return null;
        }

        return MediaFolder::query()->where('uuid', $folderUuid)->value('id');
    }
}
