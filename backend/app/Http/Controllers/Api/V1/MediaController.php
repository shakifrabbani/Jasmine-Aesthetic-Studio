<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Media\StoreMediaRequest;
use App\Http\Requests\Media\UpdateMediaRequest;
use App\Http\Requests\Media\UploadMultipleMediaRequest;
use App\Http\Resources\MediaResource;
use App\Models\Media;
use App\Services\Interfaces\MediaServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MediaController extends Controller
{
    public function __construct(private readonly MediaServiceInterface $media) {}

    public function index(): JsonResponse
    {
        $this->authorize('viewAny', Media::class);
        $perPage = (int) request()->integer('per_page', 24);

        return $this->success(MediaResource::collection($this->media->list($perPage)), 'Media retrieved successfully.');
    }

    public function trashed(): JsonResponse
    {
        $this->authorize('viewAny', Media::class);
        $perPage = (int) request()->integer('per_page', 24);

        return $this->success(MediaResource::collection($this->media->trashed($perPage)), 'Trashed media retrieved successfully.');
    }

    public function show(string $media): JsonResponse
    {
        $found = $this->media->find($media);
        $this->authorize('view', $found);

        return $this->success(new MediaResource($found), 'Media retrieved successfully.');
    }

    public function store(StoreMediaRequest $request): JsonResponse
    {
        $this->authorize('create', Media::class);
        $item = $this->media->upload($request->file('file'), $request->validated('folder_uuid'), $request->user());

        return $this->created(new MediaResource($item), 'Media uploaded successfully.');
    }

    public function storeMultiple(UploadMultipleMediaRequest $request): JsonResponse
    {
        $this->authorize('create', Media::class);
        $items = $this->media->uploadMultiple($request->file('files'), $request->validated('folder_uuid'), $request->user());

        return $this->created(MediaResource::collection($items), count($items).' media file(s) uploaded successfully.');
    }

    public function update(UpdateMediaRequest $request, string $media): JsonResponse
    {
        $this->authorize('update', $this->media->find($media));
        $updated = $this->media->update($media, $request->validated(), $request->user());

        return $this->success(new MediaResource($updated), 'Media updated successfully.');
    }

    public function destroy(Request $request, string $media): JsonResponse
    {
        $this->authorize('delete', $this->media->find($media));
        $this->media->delete($media, $request->user());

        return $this->deleted('Media deleted successfully.');
    }

    public function restore(Request $request, string $media): JsonResponse
    {
        $this->authorize('restore', Media::class);
        $restored = $this->media->restore($media, $request->user());

        return $this->success(new MediaResource($restored), 'Media restored successfully.');
    }
}
