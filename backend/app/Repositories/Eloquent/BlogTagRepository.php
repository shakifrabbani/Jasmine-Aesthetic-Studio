<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\BlogTag;
use App\Repositories\Interfaces\BlogTagRepositoryInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;

class BlogTagRepository extends BaseRepository implements BlogTagRepositoryInterface
{
    protected array $searchable = ['name'];

    protected array $sortable = ['name', 'created_at'];

    public function __construct(BlogTag $model)
    {
        parent::__construct($model);
    }

    public function findByUuid(string $uuid): ?BlogTag
    {
        /** @var BlogTag|null */
        return $this->model->newQuery()->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): BlogTag
    {
        $tag = $this->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(BlogTag::class, [$uuid]);

        $tag->update($attributes);

        return $tag->fresh() ?? $tag;
    }

    public function deleteByUuid(string $uuid): bool
    {
        return (bool) $this->findByUuid($uuid)?->delete();
    }

    public function slugExists(string $slug, ?string $exceptUuid = null): bool
    {
        return $this->model->newQuery()
            ->withTrashed()
            ->where('slug', $slug)
            ->when($exceptUuid, fn ($query) => $query->where('uuid', '!=', $exceptUuid))
            ->exists();
    }

    public function findManyByUuids(array $uuids): array
    {
        return $this->model->newQuery()->whereIn('uuid', $uuids)->pluck('id')->all();
    }
}
