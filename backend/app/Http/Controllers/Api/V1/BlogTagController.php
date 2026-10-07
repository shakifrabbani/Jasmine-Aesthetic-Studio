<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Blog\StoreBlogTagRequest;
use App\Http\Resources\BlogTagResource;
use App\Services\Interfaces\BlogTagServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BlogTagController extends Controller
{
    public function __construct(private readonly BlogTagServiceInterface $tags) {}

    public function index(): JsonResponse
    {
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(BlogTagResource::collection($this->tags->list($perPage)), 'Tags retrieved successfully.');
    }

    /** Unpaginated — used to populate the post form's tag picker. */
    public function all(): JsonResponse
    {
        return $this->success(BlogTagResource::collection($this->tags->all()), 'Tags retrieved successfully.');
    }

    public function store(StoreBlogTagRequest $request): JsonResponse
    {
        $tag = $this->tags->create($request->validated(), $request->user());

        return $this->created(new BlogTagResource($tag), 'Tag created successfully.');
    }

    public function update(StoreBlogTagRequest $request, string $tag): JsonResponse
    {
        $updated = $this->tags->update($tag, $request->validated(), $request->user());

        return $this->success(new BlogTagResource($updated), 'Tag updated successfully.');
    }

    public function destroy(Request $request, string $tag): JsonResponse
    {
        $this->tags->delete($tag, $request->user());

        return $this->deleted('Tag deleted successfully.');
    }
}
