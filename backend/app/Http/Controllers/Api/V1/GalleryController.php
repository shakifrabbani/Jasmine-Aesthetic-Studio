<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Gallery\BulkUploadGalleryRequest;
use App\Http\Requests\Gallery\ReorderGalleryRequest;
use App\Http\Requests\Gallery\StoreGalleryRequest;
use App\Http\Requests\Gallery\UpdateGalleryRequest;
use App\Http\Resources\GalleryResource;
use App\Services\Interfaces\GalleryServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The update route is PUT, but a client replacing the image must send it as
 * POST with a `_method=PUT` field (Laravel's method-spoofing) — PHP only
 * populates $_FILES for a real POST body. See ServiceController for the
 * same trick; nothing below needs to know about it.
 */
class GalleryController extends Controller
{
    public function __construct(private readonly GalleryServiceInterface $gallery) {}

    public function index(): JsonResponse
    {
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(GalleryResource::collection($this->gallery->list($perPage)), 'Gallery items retrieved successfully.');
    }

    public function trashed(): JsonResponse
    {
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(GalleryResource::collection($this->gallery->trashed($perPage)), 'Trashed gallery items retrieved successfully.');
    }

    public function categories(): JsonResponse
    {
        return $this->success($this->gallery->categories(), 'Categories retrieved successfully.');
    }

    public function show(string $gallery): JsonResponse
    {
        return $this->success(new GalleryResource($this->gallery->find($gallery)), 'Gallery item retrieved successfully.');
    }

    public function store(StoreGalleryRequest $request): JsonResponse
    {
        $item = $this->gallery->create($request->safe()->except('image'), $request->file('image'), $request->user());

        return $this->created(new GalleryResource($item), 'Photo uploaded successfully.');
    }

    public function bulkUpload(BulkUploadGalleryRequest $request): JsonResponse
    {
        $items = $this->gallery->createBatch(
            $request->safe()->except('images'),
            $request->file('images'),
            $request->user(),
        );

        return $this->created(GalleryResource::collection($items), count($items).' photo(s) uploaded successfully.');
    }

    public function update(UpdateGalleryRequest $request, string $gallery): JsonResponse
    {
        $updated = $this->gallery->update(
            $gallery,
            $request->safe()->except('image'),
            $request->file('image'),
            $request->user(),
        );

        return $this->success(new GalleryResource($updated), 'Photo updated successfully.');
    }

    public function destroy(Request $request, string $gallery): JsonResponse
    {
        $this->gallery->delete($gallery, $request->user());

        return $this->deleted('Photo deleted successfully.');
    }

    public function restore(Request $request, string $gallery): JsonResponse
    {
        $restored = $this->gallery->restore($gallery, $request->user());

        return $this->success(new GalleryResource($restored), 'Photo restored successfully.');
    }

    public function reorder(ReorderGalleryRequest $request): JsonResponse
    {
        $this->gallery->reorder($request->validated('uuids'), $request->user());

        return $this->success(null, 'Gallery reordered successfully.');
    }
}
