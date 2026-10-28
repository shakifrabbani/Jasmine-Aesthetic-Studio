<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Category\BulkCategoryStatusRequest;
use App\Http\Requests\Category\BulkDeleteCategoryRequest;
use App\Http\Requests\Category\StoreCategoryRequest;
use App\Http\Requests\Category\UpdateCategoryRequest;
use App\Http\Resources\CategoryResource;
use App\Services\Interfaces\CategoryServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Update is PUT + method-spoofing for image uploads — see ServiceController's docblock for why. */
class CategoryController extends Controller
{
    public function __construct(private readonly CategoryServiceInterface $categories) {}

    public function index(): JsonResponse
    {
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(
            CategoryResource::collection($this->categories->list($perPage)),
            'Categories retrieved successfully.',
        );
    }

    public function show(string $category): JsonResponse
    {
        return $this->success(new CategoryResource($this->categories->find($category)), 'Category retrieved successfully.');
    }

    public function store(StoreCategoryRequest $request): JsonResponse
    {
        $category = $this->categories->create($request->safe()->except('image'), $request->file('image'), $request->user());

        return $this->created(new CategoryResource($category), 'Category created successfully.');
    }

    public function update(UpdateCategoryRequest $request, string $category): JsonResponse
    {
        $updated = $this->categories->update(
            $category,
            $request->safe()->except('image'),
            $request->file('image'),
            $request->user(),
        );

        return $this->success(new CategoryResource($updated), 'Category updated successfully.');
    }

    public function destroy(Request $request, string $category): JsonResponse
    {
        $this->categories->delete($category, $request->user());

        return $this->deleted('Category deleted successfully.');
    }

    public function bulkUpdateStatus(BulkCategoryStatusRequest $request): JsonResponse
    {
        $count = $this->categories->bulkUpdateStatus($request->validated('uuids'), $request->validated('status'), $request->user());

        return $this->success(['updated' => $count], "{$count} categorie(s) marked as {$request->validated('status')}.");
    }

    public function bulkDelete(BulkDeleteCategoryRequest $request): JsonResponse
    {
        $count = $this->categories->bulkDelete($request->validated('uuids'), $request->user());

        return $this->success(['deleted' => $count], "{$count} categorie(s) deleted successfully.");
    }
}
