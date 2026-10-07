<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\BlogCategory;
use App\Models\BlogPost;
use App\Repositories\Interfaces\BlogPostRepositoryInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class BlogPostRepository extends BaseRepository implements BlogPostRepositoryInterface
{
    protected array $searchable = ['title', 'excerpt'];

    protected array $filterable = ['status', 'is_featured'];

    protected array $sortable = ['title', 'publish_date', 'display_order', 'created_at'];

    private const array WITH = ['author:id,uuid,name', 'category:id,uuid,name', 'tags:id,uuid,name,slug'];

    public function __construct(BlogPost $model)
    {
        parent::__construct($model);
    }

    public function paginate(int $perPage = 15, array $columns = ['*']): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery())
            ->with(self::WITH)
            ->paginate($perPage, $columns)
            ->withQueryString();
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?BlogPost
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var BlogPost|null */
        return $query->with(self::WITH)->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): BlogPost
    {
        $post = $this->model->newQuery()->where('uuid', $uuid)->first()
            ?? throw (new ModelNotFoundException)->setModel(BlogPost::class, [$uuid]);

        $post->update($attributes);

        return $this->findByUuid($uuid) ?? $post;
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
            ->with(self::WITH)
            ->paginate($perPage)
            ->withQueryString();
    }

    public function slugExists(string $slug, ?string $exceptUuid = null): bool
    {
        return $this->model->newQuery()
            ->withTrashed()
            ->where('slug', $slug)
            ->when($exceptUuid, fn ($query) => $query->where('uuid', '!=', $exceptUuid))
            ->exists();
    }

    public function nextDisplayOrder(): int
    {
        return ((int) $this->model->newQuery()->max('display_order')) + 1;
    }

    public function reorder(array $orderedUuids): void
    {
        DB::transaction(function () use ($orderedUuids): void {
            foreach ($orderedUuids as $index => $uuid) {
                $this->model->newQuery()->where('uuid', $uuid)->update(['display_order' => $index]);
            }
        });
    }

    /**
     * Extends base column-equality filtering with two relation-based
     * filters (`category`, `tag` — both by uuid) that
     * `BaseRepository::applyFilters()` can't express, same pattern as
     * `ReviewRepository::applyFilters()`.
     */
    protected function applyFilters(Builder $query): Builder
    {
        $query = parent::applyFilters($query);

        $filters = request()->query('filter');
        if (! is_array($filters)) {
            return $query;
        }

        if ($categoryUuid = ($filters['category'] ?? null)) {
            $categoryId = BlogCategory::query()->where('uuid', $categoryUuid)->value('id');
            $query->where('blog_category_id', $categoryId);
        }

        if ($tagUuid = ($filters['tag'] ?? null)) {
            $query->whereHas('tags', fn (Builder $q) => $q->where('uuid', $tagUuid));
        }

        return $query;
    }
}
