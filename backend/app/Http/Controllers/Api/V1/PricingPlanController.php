<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\PricingPlan\BulkDeletePricingPlanRequest;
use App\Http\Requests\PricingPlan\BulkUpdateStatusPricingPlanRequest;
use App\Http\Requests\PricingPlan\ReorderPricingPlanRequest;
use App\Http\Requests\PricingPlan\StorePricingPlanRequest;
use App\Http\Requests\PricingPlan\UpdatePricingPlanRequest;
use App\Http\Resources\PricingPlanResource;
use App\Models\PricingPlan;
use App\Services\Interfaces\PricingPlanServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PricingPlanController extends Controller
{
    public function __construct(private readonly PricingPlanServiceInterface $plans) {}

    public function index(): JsonResponse
    {
        $this->authorize('viewAny', PricingPlan::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(PricingPlanResource::collection($this->plans->list($perPage)), 'Pricing plans retrieved successfully.');
    }

    public function trashed(): JsonResponse
    {
        $this->authorize('viewAny', PricingPlan::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(PricingPlanResource::collection($this->plans->trashed($perPage)), 'Trashed pricing plans retrieved successfully.');
    }

    public function show(string $plan): JsonResponse
    {
        $found = $this->plans->find($plan);
        $this->authorize('view', $found);

        return $this->success(new PricingPlanResource($found), 'Pricing plan retrieved successfully.');
    }

    public function store(StorePricingPlanRequest $request): JsonResponse
    {
        $this->authorize('create', PricingPlan::class);
        $plan = $this->plans->create($request->validated(), $request->user());

        return $this->created(new PricingPlanResource($plan), 'Pricing plan created successfully.');
    }

    public function update(UpdatePricingPlanRequest $request, string $plan): JsonResponse
    {
        $this->authorize('update', $this->plans->find($plan));
        $updated = $this->plans->update($plan, $request->validated(), $request->user());

        return $this->success(new PricingPlanResource($updated), 'Pricing plan updated successfully.');
    }

    public function destroy(Request $request, string $plan): JsonResponse
    {
        $this->authorize('delete', $this->plans->find($plan));
        $this->plans->delete($plan, $request->user());

        return $this->deleted('Pricing plan deleted successfully.');
    }

    public function restore(Request $request, string $plan): JsonResponse
    {
        $this->authorize('restore', PricingPlan::class);
        $restored = $this->plans->restore($plan, $request->user());

        return $this->success(new PricingPlanResource($restored), 'Pricing plan restored successfully.');
    }

    public function duplicate(Request $request, string $plan): JsonResponse
    {
        $this->authorize('create', PricingPlan::class);
        $copy = $this->plans->duplicate($plan, $request->user());

        return $this->created(new PricingPlanResource($copy), 'Pricing plan duplicated successfully.');
    }

    public function reorder(ReorderPricingPlanRequest $request): JsonResponse
    {
        $this->authorize('update', PricingPlan::class);
        $this->plans->reorder($request->validated('uuids'), $request->user());

        return $this->success(null, 'Pricing plans reordered successfully.');
    }

    public function bulkDelete(BulkDeletePricingPlanRequest $request): JsonResponse
    {
        $this->authorize('delete', PricingPlan::class);
        $count = $this->plans->bulkDelete($request->validated('uuids'), $request->user());

        return $this->success(['deleted' => $count], "{$count} pricing plan(s) deleted successfully.");
    }

    public function bulkUpdateStatus(BulkUpdateStatusPricingPlanRequest $request): JsonResponse
    {
        $this->authorize('update', PricingPlan::class);
        $count = $this->plans->bulkUpdateStatus($request->validated('uuids'), $request->validated('status'), $request->user());

        return $this->success(['updated' => $count], "{$count} pricing plan(s) updated successfully.");
    }
}
