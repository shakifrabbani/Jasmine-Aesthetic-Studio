<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\MediaFolder;
use App\Repositories\Interfaces\MediaFolderRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;

class MediaFolderRepository extends BaseRepository implements MediaFolderRepositoryInterface
{
    protected array $sortable = ['name', 'created_at'];

    public function __construct(MediaFolder $model)
    {
        parent::__construct($model);
    }

    public function allWithCounts(): Collection
    {
        return $this->model->newQuery()->withCount('media')->orderBy('name')->get();
    }

    public function findByUuid(string $uuid): ?MediaFolder
    {
        /** @var MediaFolder|null */
        return $this->model->newQuery()->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): MediaFolder
    {
        $folder = $this->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(MediaFolder::class, [$uuid]);

        $folder->update($attributes);

        return $folder->fresh() ?? $folder;
    }

    public function deleteByUuid(string $uuid): bool
    {
        return (bool) $this->findByUuid($uuid)?->delete();
    }
}
