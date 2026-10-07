<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\BlogCategory;
use App\Models\BlogPost;
use App\Models\User;
use App\Repositories\Interfaces\BlogPostRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\BlogTagServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use App\Services\Interfaces\BlogPostServiceInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class BlogPostService implements BlogPostServiceInterface
{
    private const string FEATURED_IMAGE_DIRECTORY = 'blog/posts';

    private const string OG_IMAGE_DIRECTORY = 'blog/og';

    public function __construct(
        private readonly BlogPostRepositoryInterface $repository,
        private readonly BlogTagServiceInterface $tags,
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

    public function find(string $uuid): BlogPost
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(BlogPost::class, [$uuid]);
    }

    public function create(array $data, ?UploadedFile $featuredImage, ?UploadedFile $ogImage, ?User $actor): BlogPost
    {
        $data['slug'] = $this->resolveSlug($data['title'], $data['slug'] ?? null);
        $data['display_order'] ??= $this->repository->nextDisplayOrder();
        $data['author_id'] = $this->resolveAuthorId($data['author_uuid'] ?? null, $actor);
        $data['blog_category_id'] = $this->resolveCategoryId($data['category_uuid'] ?? null);
        $tagNames = Arr::pull($data, 'tag_names', []);

        if ($featuredImage) {
            $data['featured_image_path'] = $this->fileUpload->uploadImage($featuredImage, self::FEATURED_IMAGE_DIRECTORY);
        }
        if ($ogImage) {
            $data['og_image_path'] = $this->fileUpload->uploadImage($ogImage, self::OG_IMAGE_DIRECTORY);
        }

        $post = DB::transaction(function () use ($data, $tagNames) {
            /** @var BlogPost $post */
            $post = $this->repository->create(Arr::except($data, ['author_uuid', 'category_uuid']));
            $post->tags()->sync($this->resolveTagIds($tagNames));

            return $post;
        });
        $post = $this->find($post->uuid);

        $this->activityLog->log($actor, 'blog_post.created', "New blog post \"{$post->title}\" created", $post);

        return $post;
    }

    public function update(string $uuid, array $data, ?UploadedFile $featuredImage, ?UploadedFile $ogImage, ?User $actor): BlogPost
    {
        $existing = $this->find($uuid);

        $data['slug'] = $data['slug']
            ?? ($data['title'] !== $existing->title ? $this->resolveSlug($data['title'], null, $uuid) : $existing->slug);
        $data['author_id'] = $this->resolveAuthorId($data['author_uuid'] ?? null, $actor);
        $data['blog_category_id'] = $this->resolveCategoryId($data['category_uuid'] ?? null);
        $tagNamesProvided = array_key_exists('tag_names', $data);
        $tagNames = Arr::pull($data, 'tag_names', []);

        if ($featuredImage) {
            $this->fileUpload->delete($existing->featured_image_path);
            $data['featured_image_path'] = $this->fileUpload->uploadImage($featuredImage, self::FEATURED_IMAGE_DIRECTORY);
        }
        if ($ogImage) {
            $this->fileUpload->delete($existing->og_image_path);
            $data['og_image_path'] = $this->fileUpload->uploadImage($ogImage, self::OG_IMAGE_DIRECTORY);
        }

        $post = DB::transaction(function () use ($uuid, $data, $tagNamesProvided, $tagNames) {
            $post = $this->repository->updateByUuid($uuid, Arr::except($data, ['author_uuid', 'category_uuid']));
            if ($tagNamesProvided) {
                $post->tags()->sync($this->resolveTagIds($tagNames));
            }

            return $post;
        });
        $post = $this->find($post->uuid);

        $this->activityLog->log($actor, 'blog_post.updated', "Blog post \"{$post->title}\" was updated", $post);

        return $post;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $post = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'blog_post.deleted', "Blog post \"{$post->title}\" was deleted", $post);
    }

    public function restore(string $uuid, ?User $actor): BlogPost
    {
        $this->repository->restoreByUuid($uuid);
        $post = $this->find($uuid);

        $this->activityLog->log($actor, 'blog_post.restored', "Blog post \"{$post->title}\" was restored", $post);

        return $post;
    }

    public function reorder(array $orderedUuids, ?User $actor): void
    {
        $this->repository->reorder($orderedUuids);

        $this->activityLog->log($actor, 'blog_post.reordered', 'Blog posts were reordered');
    }

    private function resolveAuthorId(?string $authorUuid, ?User $actor): ?int
    {
        if ($authorUuid) {
            $user = User::query()->where('uuid', $authorUuid)->first()
                ?? throw (new ModelNotFoundException)->setModel(User::class, [$authorUuid]);

            return $user->id;
        }

        // No author explicitly chosen — default to whoever is creating/
        // editing the post, since every post needs one and this is almost
        // always what's actually meant.
        return $actor?->id;
    }

    private function resolveCategoryId(?string $categoryUuid): ?int
    {
        if (! $categoryUuid) {
            return null;
        }

        return BlogCategory::query()->where('uuid', $categoryUuid)->value('id');
    }

    /**
     * @param  string[]  $names
     * @return int[]
     */
    private function resolveTagIds(array $names): array
    {
        return collect($names)
            ->filter(fn ($name) => trim((string) $name) !== '')
            ->map(fn ($name) => $this->tags->findOrCreateByName($name)->id)
            ->unique()
            ->values()
            ->all();
    }

    private function resolveSlug(string $title, ?string $provided, ?string $exceptUuid = null): string
    {
        if ($provided) {
            return $provided;
        }

        $base = Str::slug($title);
        $slug = $base;
        $suffix = 1;

        while ($this->repository->slugExists($slug, $exceptUuid)) {
            $suffix++;
            $slug = "{$base}-{$suffix}";
        }

        return $slug;
    }
}
