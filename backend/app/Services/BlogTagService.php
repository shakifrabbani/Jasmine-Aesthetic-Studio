<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\BlogTag;
use App\Models\User;
use App\Repositories\Interfaces\BlogTagRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\BlogTagServiceInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Str;

final class BlogTagService implements BlogTagServiceInterface
{
    public function __construct(
        private readonly BlogTagRepositoryInterface $repository,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function list(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginate($perPage);
    }

    public function all(): Collection
    {
        return $this->repository->all();
    }

    public function find(string $uuid): BlogTag
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(BlogTag::class, [$uuid]);
    }

    public function create(array $data, ?User $actor): BlogTag
    {
        $data['slug'] = Str::slug($data['name']);

        /** @var BlogTag $tag */
        $tag = $this->repository->create($data);

        $this->activityLog->log($actor, 'blog_tag.created', "New tag \"{$tag->name}\" added", $tag);

        return $tag;
    }

    public function findOrCreateByName(string $name): BlogTag
    {
        $slug = Str::slug($name);
        /** @var BlogTag|null $existing */
        $existing = BlogTag::query()->where('slug', $slug)->first();

        if ($existing) {
            return $existing;
        }

        /** @var BlogTag */
        return $this->repository->create(['name' => trim($name), 'slug' => $slug]);
    }

    public function update(string $uuid, array $data, ?User $actor): BlogTag
    {
        $data['slug'] = Str::slug($data['name']);
        $tag = $this->repository->updateByUuid($uuid, $data);

        $this->activityLog->log($actor, 'blog_tag.updated', "Tag \"{$tag->name}\" was updated", $tag);

        return $tag;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $tag = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'blog_tag.deleted', "Tag \"{$tag->name}\" was deleted", $tag);
    }
}
