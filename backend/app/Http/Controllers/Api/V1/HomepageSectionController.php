<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\WebsiteContent\UpdateHomepageSectionRequest;
use App\Http\Resources\HomepageSectionResource;
use App\Services\Interfaces\HomepageSectionServiceInterface;
use Illuminate\Http\JsonResponse;

/** A fixed, seeded set of rows keyed by section_key — no create/delete, only show/update. */
class HomepageSectionController extends Controller
{
    public function __construct(private readonly HomepageSectionServiceInterface $sections) {}

    public function index(): JsonResponse
    {
        return $this->success(HomepageSectionResource::collection($this->sections->all()), 'Homepage sections retrieved successfully.');
    }

    public function show(string $section): JsonResponse
    {
        return $this->success(new HomepageSectionResource($this->sections->find($section)), 'Homepage section retrieved successfully.');
    }

    public function update(UpdateHomepageSectionRequest $request, string $section): JsonResponse
    {
        $updated = $this->sections->update($section, $request->validated(), $request->user());

        return $this->success(new HomepageSectionResource($updated), 'Homepage section updated successfully.');
    }
}
