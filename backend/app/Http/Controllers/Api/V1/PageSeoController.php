<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\WebsiteContent\UpdatePageSeoRequest;
use App\Http\Resources\PageSeoResource;
use App\Services\Interfaces\PageSeoServiceInterface;
use Illuminate\Http\JsonResponse;

/** A fixed, seeded set of rows keyed by page_key — no create/delete, only show/update. */
class PageSeoController extends Controller
{
    public function __construct(private readonly PageSeoServiceInterface $pages) {}

    public function index(): JsonResponse
    {
        return $this->success(PageSeoResource::collection($this->pages->all()), 'Page SEO entries retrieved successfully.');
    }

    public function show(string $page): JsonResponse
    {
        return $this->success(new PageSeoResource($this->pages->find($page)), 'Page SEO retrieved successfully.');
    }

    public function update(UpdatePageSeoRequest $request, string $page): JsonResponse
    {
        $updated = $this->pages->update(
            $page,
            $request->safe()->except('og_image'),
            $request->file('og_image'),
            $request->user(),
        );

        return $this->success(new PageSeoResource($updated), 'Page SEO updated successfully.');
    }
}
