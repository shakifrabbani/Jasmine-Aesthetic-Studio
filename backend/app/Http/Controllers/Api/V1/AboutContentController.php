<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\WebsiteContent\UpdateAboutContentRequest;
use App\Http\Resources\AboutContentResource;
use App\Services\Interfaces\AboutContentServiceInterface;
use Illuminate\Http\JsonResponse;

/** Singleton resource — no index/store/destroy, just show/update of the one row. */
class AboutContentController extends Controller
{
    public function __construct(private readonly AboutContentServiceInterface $aboutContent) {}

    public function show(): JsonResponse
    {
        return $this->success(new AboutContentResource($this->aboutContent->get()), 'About content retrieved successfully.');
    }

    public function update(UpdateAboutContentRequest $request): JsonResponse
    {
        $updated = $this->aboutContent->update(
            $request->safe()->except(['new_images', 'remove_images']),
            $request->file('new_images', []),
            $request->validated('remove_images') ?? [],
            $request->user(),
        );

        return $this->success(new AboutContentResource($updated), 'About content updated successfully.');
    }
}
