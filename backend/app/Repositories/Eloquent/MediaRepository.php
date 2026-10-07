<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\Media;
use App\Models\MediaFolder;
use App\Repositories\Interfaces\MediaRepositoryInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;

class MediaRepository extends BaseRepository implements MediaRepositoryInterface
{
    protected array $searchable = ['name', 'original_filename'];

    protected array $filterable = ['extension'];

    protected array $sortable = ['name', 'size', 'created_at'];

    public function __construct(Media $model)
    {
        parent::__construct($model);
    }

    public function paginate(int $perPage = 15, array $columns = ['*']): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery())
            ->with('folder:id,uuid,name')
            ->paginate($perPage, $columns)
            ->withQueryString();
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?Media
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var Media|null */
        return $query->with('folder:id,uuid,name')->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): Media
    {
        $media = $this->model->newQuery()->where('uuid', $uuid)->first()
            ?? throw (new ModelNotFoundException)->setModel(Media::class, [$uuid]);

        $media->update($attributes);

        return $this->findByUuid($uuid) ?? $media;
    }

    public function deleteByUuid(string $uuid): bool
    {
        return (bool) $this->model->newQuery()->where('uuid', $uuid)->first()?->delete();
    }

    public function restoreByUuid(string $uuid): bool
    {
        return (bool) $this->findByUuid($uuid, withTrashed: true)?->restore();
    }

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery()->onlyTrashed())
            ->with('folder:id,uuid,name')
            ->paginate($perPage)
            ->withQueryString();
    }

    /** Relation-based `filter[folder]=<folder-uuid>` — not expressible via the base column-equality filtering. */
    protected function applyFilters(Builder $query): Builder
    {
        $query = parent::applyFilters($query);

        $filters = request()->query('filter');
        if (! is_array($filters)) {
            return $query;
        }

        if ($folderUuid = ($filters['folder'] ?? null)) {
            $folderId = $folderUuid === 'unfiled'
                ? null
                : MediaFolder::query()->where('uuid', $folderUuid)->value('id');

            $folderUuid === 'unfiled' ? $query->whereNull('folder_id') : $query->where('folder_id', $folderId);
        }

        return $query;
    }
}
