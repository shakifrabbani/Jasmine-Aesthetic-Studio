<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Offer\StoreOfferRequest;
use App\Http\Requests\Offer\UpdateOfferRequest;
use App\Http\Resources\OfferResource;
use App\Models\Offer;
use App\Services\Interfaces\OfferServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Update is PUT, but a client replacing banner_image/thumbnail must send it
 * as POST with a `_method=PUT` field — same method-spoofing trick as
 * ServiceController/GalleryController.
 */
class OfferController extends Controller
{
    public function __construct(private readonly OfferServiceInterface $offers) {}

    public function index(): JsonResponse
    {
        $this->authorize('viewAny', Offer::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(OfferResource::collection($this->offers->list($perPage)), 'Offers retrieved successfully.');
    }

    public function trashed(): JsonResponse
    {
        $this->authorize('viewAny', Offer::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(OfferResource::collection($this->offers->trashed($perPage)), 'Trashed offers retrieved successfully.');
    }

    public function show(string $offer): JsonResponse
    {
        $found = $this->offers->find($offer);
        $this->authorize('view', $found);

        return $this->success(new OfferResource($found), 'Offer retrieved successfully.');
    }

    public function store(StoreOfferRequest $request): JsonResponse
    {
        $this->authorize('create', Offer::class);
        $offer = $this->offers->create(
            $request->safe()->except(['banner_image', 'thumbnail']),
            $request->file('banner_image'),
            $request->file('thumbnail'),
            $request->user(),
        );

        return $this->created(new OfferResource($offer), 'Offer created successfully.');
    }

    public function update(UpdateOfferRequest $request, string $offer): JsonResponse
    {
        $this->authorize('update', $this->offers->find($offer));
        $updated = $this->offers->update(
            $offer,
            $request->safe()->except(['banner_image', 'thumbnail']),
            $request->file('banner_image'),
            $request->file('thumbnail'),
            $request->user(),
        );

        return $this->success(new OfferResource($updated), 'Offer updated successfully.');
    }

    public function destroy(Request $request, string $offer): JsonResponse
    {
        $this->authorize('delete', $this->offers->find($offer));
        $this->offers->delete($offer, $request->user());

        return $this->deleted('Offer deleted successfully.');
    }

    public function restore(Request $request, string $offer): JsonResponse
    {
        $this->authorize('restore', Offer::class);
        $restored = $this->offers->restore($offer, $request->user());

        return $this->success(new OfferResource($restored), 'Offer restored successfully.');
    }

    public function duplicate(Request $request, string $offer): JsonResponse
    {
        $this->authorize('create', Offer::class);
        $copy = $this->offers->duplicate($offer, $request->user());

        return $this->created(new OfferResource($copy), 'Offer duplicated successfully.');
    }

    public function activate(Request $request, string $offer): JsonResponse
    {
        $this->authorize('update', $this->offers->find($offer));
        $updated = $this->offers->activate($offer, $request->user());

        return $this->success(new OfferResource($updated), 'Offer activated successfully.');
    }

    public function deactivate(Request $request, string $offer): JsonResponse
    {
        $this->authorize('update', $this->offers->find($offer));
        $updated = $this->offers->deactivate($offer, $request->user());

        return $this->success(new OfferResource($updated), 'Offer deactivated successfully.');
    }
}
