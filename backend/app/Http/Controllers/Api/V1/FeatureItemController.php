<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\CmsStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\FeatureItem\ReorderFeatureItemRequest;
use App\Http\Requests\FeatureItem\StoreFeatureItemRequest;
use App\Http\Requests\FeatureItem\UpdateFeatureItemRequest;
use App\Http\Resources\FeatureItemResource;
use App\Models\FeatureItem;
use App\Services\Interfaces\FeatureItemServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** ?filter[group]=about|why_choose_us on index separates the two sections this table backs. */
class FeatureItemController extends Controller
{
    public function __construct(private readonly FeatureItemServiceInterface $featureItems) {}

    public function index(): JsonResponse
    {
        $this->authorize('viewAny', FeatureItem::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(FeatureItemResource::collection($this->featureItems->list($perPage)), 'Features retrieved successfully.');
    }

    public function trashed(): JsonResponse
    {
        $this->authorize('viewAny', FeatureItem::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(FeatureItemResource::collection($this->featureItems->trashed($perPage)), 'Trashed features retrieved successfully.');
    }

    public function show(string $featureItem): JsonResponse
    {
        $found = $this->featureItems->find($featureItem);
        $this->authorize('view', $found);

        return $this->success(new FeatureItemResource($found), 'Feature retrieved successfully.');
    }

    public function store(StoreFeatureItemRequest $request): JsonResponse
    {
        $this->authorize('create', FeatureItem::class);
        $item = $this->featureItems->create($request->validated(), $request->user());

        return $this->created(new FeatureItemResource($item), 'Feature created successfully.');
    }

    public function update(UpdateFeatureItemRequest $request, string $featureItem): JsonResponse
    {
        $this->authorize('update', $this->featureItems->find($featureItem));
        $updated = $this->featureItems->update($featureItem, $request->validated(), $request->user());

        return $this->success(new FeatureItemResource($updated), 'Feature updated successfully.');
    }

    public function activate(Request $request, string $featureItem): JsonResponse
    {
        $this->authorize('update', $this->featureItems->find($featureItem));
        $updated = $this->featureItems->updateStatus($featureItem, CmsStatus::Active->value, $request->user());

        return $this->success(new FeatureItemResource($updated), 'Feature activated successfully.');
    }

    public function deactivate(Request $request, string $featureItem): JsonResponse
    {
        $this->authorize('update', $this->featureItems->find($featureItem));
        $updated = $this->featureItems->updateStatus($featureItem, CmsStatus::Inactive->value, $request->user());

        return $this->success(new FeatureItemResource($updated), 'Feature deactivated successfully.');
    }

    public function destroy(Request $request, string $featureItem): JsonResponse
    {
        $this->authorize('delete', $this->featureItems->find($featureItem));
        $this->featureItems->delete($featureItem, $request->user());

        return $this->deleted('Feature deleted successfully.');
    }

    public function restore(Request $request, string $featureItem): JsonResponse
    {
        $this->authorize('restore', FeatureItem::class);
        $restored = $this->featureItems->restore($featureItem, $request->user());

        return $this->success(new FeatureItemResource($restored), 'Feature restored successfully.');
    }

    public function reorder(ReorderFeatureItemRequest $request): JsonResponse
    {
        $this->authorize('update', FeatureItem::class);
        $this->featureItems->reorder($request->validated('uuids'), $request->user());

        return $this->success(null, 'Features reordered successfully.');
    }
}
