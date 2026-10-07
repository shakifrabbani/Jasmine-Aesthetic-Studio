<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Blog\StoreBlogCategoryRequest;
use App\Http\Requests\Blog\UpdateBlogCategoryRequest;
use App\Http\Resources\BlogCategoryResource;
use App\Models\BlogCategory;
use App\Services\Interfaces\BlogCategoryServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Update is PUT + method-spoofing for image uploads — see ServiceController's docblock for why. */
class BlogCategoryController extends Controller
{
    public function __construct(private readonly BlogCategoryServiceInterface $categories) {}

    public function index(): JsonResponse
    {
        $this->authorize('viewAny', BlogCategory::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(BlogCategoryResource::collection($this->categories->list($perPage)), 'Blog categories retrieved successfully.');
    }

    public function trashed(): JsonResponse
    {
        $this->authorize('viewAny', BlogCategory::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(BlogCategoryResource::collection($this->categories->trashed($perPage)), 'Trashed blog categories retrieved successfully.');
    }

    public function show(string $category): JsonResponse
    {
        $found = $this->categories->find($category);
        $this->authorize('view', $found);

        return $this->success(new BlogCategoryResource($found), 'Blog category retrieved successfully.');
    }

    public function store(StoreBlogCategoryRequest $request): JsonResponse
    {
        $this->authorize('create', BlogCategory::class);
        $category = $this->categories->create($request->safe()->except('image'), $request->file('image'), $request->user());

        return $this->created(new BlogCategoryResource($category), 'Blog category created successfully.');
    }

    public function update(UpdateBlogCategoryRequest $request, string $category): JsonResponse
    {
        $this->authorize('update', $this->categories->find($category));
        $updated = $this->categories->update(
            $category,
            $request->safe()->except('image'),
            $request->file('image'),
            $request->user(),
        );

        return $this->success(new BlogCategoryResource($updated), 'Blog category updated successfully.');
    }

    public function destroy(Request $request, string $category): JsonResponse
    {
        $this->authorize('delete', $this->categories->find($category));
        $this->categories->delete($category, $request->user());

        return $this->deleted('Blog category deleted successfully.');
    }

    public function restore(Request $request, string $category): JsonResponse
    {
        $this->authorize('restore', BlogCategory::class);
        $restored = $this->categories->restore($category, $request->user());

        return $this->success(new BlogCategoryResource($restored), 'Blog category restored successfully.');
    }
}
