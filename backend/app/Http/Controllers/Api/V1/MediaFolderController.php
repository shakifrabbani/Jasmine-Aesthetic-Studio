<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Media\StoreMediaFolderRequest;
use App\Http\Resources\MediaFolderResource;
use App\Models\MediaFolder;
use App\Services\Interfaces\MediaFolderServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MediaFolderController extends Controller
{
    public function __construct(private readonly MediaFolderServiceInterface $folders) {}

    public function index(): JsonResponse
    {
        $this->authorize('viewAny', MediaFolder::class);

        return $this->success(MediaFolderResource::collection($this->folders->all()), 'Folders retrieved successfully.');
    }

    public function store(StoreMediaFolderRequest $request): JsonResponse
    {
        $this->authorize('create', MediaFolder::class);
        $folder = $this->folders->create($request->validated(), $request->user());

        return $this->created(new MediaFolderResource($folder), 'Folder created successfully.');
    }

    public function update(StoreMediaFolderRequest $request, string $folder): JsonResponse
    {
        $this->authorize('update', $this->folders->find($folder));
        $updated = $this->folders->update($folder, $request->validated(), $request->user());

        return $this->success(new MediaFolderResource($updated), 'Folder renamed successfully.');
    }

    public function destroy(Request $request, string $folder): JsonResponse
    {
        $this->authorize('delete', $this->folders->find($folder));
        $this->folders->delete($folder, $request->user());

        return $this->deleted('Folder deleted successfully.');
    }
}
