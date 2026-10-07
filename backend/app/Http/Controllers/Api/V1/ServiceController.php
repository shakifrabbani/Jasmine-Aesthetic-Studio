<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Service\BulkDeleteServiceRequest;
use App\Http\Requests\Service\BulkUpdateStatusServiceRequest;
use App\Http\Requests\Service\StoreServiceRequest;
use App\Http\Requests\Service\UpdateBranchServiceSettingsRequest;
use App\Http\Requests\Service\UpdateServiceRequest;
use App\Http\Resources\ServiceResource;
use App\Models\Branch;
use App\Models\Service;
use App\Services\Interfaces\BranchMenuServiceInterface;
use App\Services\Interfaces\ServiceCatalogServiceInterface;
use App\Support\BranchContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The update route is PUT, but a client uploading a replacement image must
 * send it as POST with a `_method=PUT` field (Laravel's method-spoofing) —
 * PHP only populates $_FILES for a real POST body, never for PUT/PATCH,
 * regardless of framework. Laravel's spoofing still routes it here and
 * reports the method as PUT; nothing below needs to know about the trick.
 */
class ServiceController extends Controller
{
    public function __construct(
        private readonly ServiceCatalogServiceInterface $services,
        private readonly BranchMenuServiceInterface $branchMenu,
        private readonly BranchContext $branchContext,
    ) {}

    public function index(): JsonResponse
    {
        $perPage = (int) request()->integer('per_page', 15);

        // ?catalogue=salon — the salon menu (Super Admin catalogue pages);
        // otherwise the branch in context's menu. ?include_hidden=1 also
        // lists salon items the branch hides (its menu management page).
        return $this->success(
            ServiceResource::collection($this->services->list(
                $perPage,
                salonOnly: request()->query('catalogue') === 'salon',
                includeHidden: request()->boolean('include_hidden'),
            )),
            'Services retrieved successfully.',
        );
    }

    public function trashed(): JsonResponse
    {
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(
            ServiceResource::collection($this->services->trashed($perPage)),
            'Trashed services retrieved successfully.',
        );
    }

    public function categories(): JsonResponse
    {
        return $this->success($this->services->categories(), 'Categories retrieved successfully.');
    }

    public function show(string $service): JsonResponse
    {
        return $this->success(new ServiceResource($this->services->find($service)), 'Service retrieved successfully.');
    }

    public function store(StoreServiceRequest $request): JsonResponse
    {
        $service = $this->services->create($request->safe()->except('image'), $request->file('image'), $request->user());

        return $this->created(new ServiceResource($service), 'Service created successfully.');
    }

    public function update(UpdateServiceRequest $request, string $service): JsonResponse
    {
        $updated = $this->services->update(
            $service,
            $request->safe()->except('image'),
            $request->file('image'),
            $request->user(),
        );

        return $this->success(new ServiceResource($updated), 'Service updated successfully.');
    }

    public function destroy(Request $request, string $service): JsonResponse
    {
        $this->services->delete($service, $request->user());

        return $this->deleted('Service deleted successfully.');
    }

    /** The branch in context's own price / visibility for a salon-menu item. */
    public function updateBranchSettings(UpdateBranchServiceSettingsRequest $request, string $service): JsonResponse
    {
        $found = $this->services->find($service);
        $branch = $this->branchContext->branch();
        $this->branchMenu->updateSettings($found, $branch, $request->validated(), $request->user());

        return $this->success($this->atBranch($found, $branch), "Saved for {$branch->name}.");
    }

    /** Back to the salon menu's defaults at this branch. */
    public function resetBranchSettings(Request $request, string $service): JsonResponse
    {
        $found = $this->services->find($service);
        $branch = $this->branchContext->branch();
        $this->branchMenu->resetSettings($found, $branch, $request->user());

        return $this->success($this->atBranch($found, $branch), "Back to the salon menu's price at {$branch->name}.");
    }

    private function atBranch(Service $service, Branch $branch): ServiceResource
    {
        $service->unsetRelation('branchSetting')->load(['branch', 'branchSetting' => fn ($q) => $q->where('branch_id', $branch->getKey())]);

        return new ServiceResource($service);
    }

    public function restore(Request $request, string $service): JsonResponse
    {
        $restored = $this->services->restore($service, $request->user());

        return $this->success(new ServiceResource($restored), 'Service restored successfully.');
    }

    public function bulkDelete(BulkDeleteServiceRequest $request): JsonResponse
    {
        $count = $this->services->bulkDelete($request->validated('uuids'), $request->user());

        return $this->success(['deleted' => $count], "{$count} service(s) deleted successfully.");
    }

    public function bulkUpdateStatus(BulkUpdateStatusServiceRequest $request): JsonResponse
    {
        $count = $this->services->bulkUpdateStatus(
            $request->validated('uuids'),
            $request->validated('status'),
            $request->user(),
        );

        return $this->success(['updated' => $count], "{$count} service(s) updated successfully.");
    }
}
