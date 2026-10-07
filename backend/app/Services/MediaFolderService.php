<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\MediaFolder;
use App\Models\User;
use App\Repositories\Interfaces\MediaFolderRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\MediaFolderServiceInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;

final class MediaFolderService implements MediaFolderServiceInterface
{
    public function __construct(
        private readonly MediaFolderRepositoryInterface $repository,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function all(): Collection
    {
        return $this->repository->allWithCounts();
    }

    public function find(string $uuid): MediaFolder
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(MediaFolder::class, [$uuid]);
    }

    public function create(array $data, ?User $actor): MediaFolder
    {
        /** @var MediaFolder $folder */
        $folder = $this->repository->create($data);

        $this->activityLog->log($actor, 'media_folder.created', "New folder \"{$folder->name}\" created", $folder);

        return $folder;
    }

    public function update(string $uuid, array $data, ?User $actor): MediaFolder
    {
        $folder = $this->repository->updateByUuid($uuid, $data);

        $this->activityLog->log($actor, 'media_folder.updated', "Folder renamed to \"{$folder->name}\"", $folder);

        return $folder;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $folder = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'media_folder.deleted', "Folder \"{$folder->name}\" was deleted", $folder);
    }
}
