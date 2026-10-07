<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Blog\ReorderBlogPostRequest;
use App\Http\Requests\Blog\StoreBlogPostRequest;
use App\Http\Requests\Blog\UpdateBlogPostRequest;
use App\Http\Resources\BlogPostResource;
use App\Models\BlogPost;
use App\Services\Interfaces\BlogPostServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Update is PUT, but a client replacing featured_image/og_image must send
 * it as POST with a `_method=PUT` field — same method-spoofing trick as
 * every other image-owning controller in this app.
 */
class BlogPostController extends Controller
{
    public function __construct(private readonly BlogPostServiceInterface $posts) {}

    public function index(): JsonResponse
    {
        $this->authorize('viewAny', BlogPost::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(BlogPostResource::collection($this->posts->list($perPage)), 'Blog posts retrieved successfully.');
    }

    public function trashed(): JsonResponse
    {
        $this->authorize('viewAny', BlogPost::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(BlogPostResource::collection($this->posts->trashed($perPage)), 'Trashed blog posts retrieved successfully.');
    }

    public function show(string $post): JsonResponse
    {
        $found = $this->posts->find($post);
        $this->authorize('view', $found);

        return $this->success(new BlogPostResource($found), 'Blog post retrieved successfully.');
    }

    public function store(StoreBlogPostRequest $request): JsonResponse
    {
        $this->authorize('create', BlogPost::class);
        $post = $this->posts->create(
            $request->safe()->except(['featured_image', 'og_image']),
            $request->file('featured_image'),
            $request->file('og_image'),
            $request->user(),
        );

        return $this->created(new BlogPostResource($post), 'Blog post created successfully.');
    }

    public function update(UpdateBlogPostRequest $request, string $post): JsonResponse
    {
        $this->authorize('update', $this->posts->find($post));
        $updated = $this->posts->update(
            $post,
            $request->safe()->except(['featured_image', 'og_image']),
            $request->file('featured_image'),
            $request->file('og_image'),
            $request->user(),
        );

        return $this->success(new BlogPostResource($updated), 'Blog post updated successfully.');
    }

    public function destroy(Request $request, string $post): JsonResponse
    {
        $this->authorize('delete', $this->posts->find($post));
        $this->posts->delete($post, $request->user());

        return $this->deleted('Blog post deleted successfully.');
    }

    public function restore(Request $request, string $post): JsonResponse
    {
        $this->authorize('restore', BlogPost::class);
        $restored = $this->posts->restore($post, $request->user());

        return $this->success(new BlogPostResource($restored), 'Blog post restored successfully.');
    }

    public function reorder(ReorderBlogPostRequest $request): JsonResponse
    {
        $this->authorize('update', BlogPost::class);
        $this->posts->reorder($request->validated('uuids'), $request->user());

        return $this->success(null, 'Blog posts reordered successfully.');
    }
}
