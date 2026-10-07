<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\CmsStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\HeroSlide\ReorderHeroSlideRequest;
use App\Http\Requests\HeroSlide\StoreHeroSlideRequest;
use App\Http\Requests\HeroSlide\UpdateHeroSlideRequest;
use App\Http\Resources\HeroSlideResource;
use App\Models\HeroSlide;
use App\Services\Interfaces\HeroSlideServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Update is PUT, but a client replacing hero_image/background_image must
 * send it as POST with a `_method=PUT` field — same method-spoofing trick as
 * ServiceController/GalleryController/OfferController.
 */
class HeroSlideController extends Controller
{
    public function __construct(private readonly HeroSlideServiceInterface $heroSlides) {}

    public function index(): JsonResponse
    {
        $this->authorize('viewAny', HeroSlide::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(HeroSlideResource::collection($this->heroSlides->list($perPage)), 'Hero slides retrieved successfully.');
    }

    public function trashed(): JsonResponse
    {
        $this->authorize('viewAny', HeroSlide::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(HeroSlideResource::collection($this->heroSlides->trashed($perPage)), 'Trashed hero slides retrieved successfully.');
    }

    public function show(string $heroSlide): JsonResponse
    {
        $found = $this->heroSlides->find($heroSlide);
        $this->authorize('view', $found);

        return $this->success(new HeroSlideResource($found), 'Hero slide retrieved successfully.');
    }

    public function store(StoreHeroSlideRequest $request): JsonResponse
    {
        $this->authorize('create', HeroSlide::class);
        $slide = $this->heroSlides->create(
            $request->safe()->except(['hero_image', 'background_image']),
            $request->file('hero_image'),
            $request->file('background_image'),
            $request->user(),
        );

        return $this->created(new HeroSlideResource($slide), 'Hero slide created successfully.');
    }

    public function update(UpdateHeroSlideRequest $request, string $heroSlide): JsonResponse
    {
        $this->authorize('update', $this->heroSlides->find($heroSlide));
        $updated = $this->heroSlides->update(
            $heroSlide,
            $request->safe()->except(['hero_image', 'background_image']),
            $request->file('hero_image'),
            $request->file('background_image'),
            $request->user(),
        );

        return $this->success(new HeroSlideResource($updated), 'Hero slide updated successfully.');
    }

    public function activate(Request $request, string $heroSlide): JsonResponse
    {
        $this->authorize('update', $this->heroSlides->find($heroSlide));
        $updated = $this->heroSlides->updateStatus($heroSlide, CmsStatus::Active->value, $request->user());

        return $this->success(new HeroSlideResource($updated), 'Hero slide activated successfully.');
    }

    public function deactivate(Request $request, string $heroSlide): JsonResponse
    {
        $this->authorize('update', $this->heroSlides->find($heroSlide));
        $updated = $this->heroSlides->updateStatus($heroSlide, CmsStatus::Inactive->value, $request->user());

        return $this->success(new HeroSlideResource($updated), 'Hero slide deactivated successfully.');
    }

    public function destroy(Request $request, string $heroSlide): JsonResponse
    {
        $this->authorize('delete', $this->heroSlides->find($heroSlide));
        $this->heroSlides->delete($heroSlide, $request->user());

        return $this->deleted('Hero slide deleted successfully.');
    }

    public function restore(Request $request, string $heroSlide): JsonResponse
    {
        $this->authorize('restore', HeroSlide::class);
        $restored = $this->heroSlides->restore($heroSlide, $request->user());

        return $this->success(new HeroSlideResource($restored), 'Hero slide restored successfully.');
    }

    public function reorder(ReorderHeroSlideRequest $request): JsonResponse
    {
        $this->authorize('update', HeroSlide::class);
        $this->heroSlides->reorder($request->validated('uuids'), $request->user());

        return $this->success(null, 'Hero slides reordered successfully.');
    }
}
