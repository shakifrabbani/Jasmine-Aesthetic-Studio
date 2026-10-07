<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Branch\StoreBranchRequest;
use App\Http\Requests\Branch\UpdateBranchRequest;
use App\Http\Requests\Branch\UpdateBranchStatusRequest;
use App\Http\Requests\Branch\UpdateOwnBranchRequest;
use App\Http\Resources\BranchResource;
use App\Http\Resources\BranchSummaryResource;
use App\Services\Interfaces\BranchServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Super Admin only (see routes/api/v1.php) — creating, editing,
 * (de)activating and comparing branches. Branch Admins never reach this.
 */
class BranchController extends Controller
{
    public function __construct(private readonly BranchServiceInterface $branches) {}

    public function index(): JsonResponse
    {
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(BranchResource::collection($this->branches->list($perPage)), 'Branches retrieved successfully.');
    }

    /** Compact list of every branch for pickers and the branch switcher. */
    public function options(): JsonResponse
    {
        return $this->success(
            BranchSummaryResource::collection($this->branches->options(request()->boolean('active'))),
            'Branches retrieved successfully.',
        );
    }

    public function overview(): JsonResponse
    {
        return $this->success($this->branches->overview(), 'Branch overview retrieved successfully.');
    }

    public function show(string $branch): JsonResponse
    {
        return $this->success(new BranchResource($this->branches->find($branch)), 'Branch retrieved successfully.');
    }

    public function store(StoreBranchRequest $request): JsonResponse
    {
        $branch = $this->branches->create($request->validated(), $request->user());

        return $this->created(new BranchResource($branch), 'Branch created successfully.');
    }

    public function update(UpdateBranchRequest $request, string $branch): JsonResponse
    {
        $updated = $this->branches->update($branch, $request->validated(), $request->user());

        return $this->success(new BranchResource($updated), 'Branch updated successfully.');
    }

    /** The signed-in Branch Admin's own branch. */
    public function mine(Request $request): JsonResponse
    {
        return $this->success(new BranchResource($this->branches->find($request->user()->branch->uuid)), 'Branch retrieved successfully.');
    }

    public function updateMine(UpdateOwnBranchRequest $request): JsonResponse
    {
        $updated = $this->branches->update($request->user()->branch->uuid, $request->validated(), $request->user());

        return $this->success(new BranchResource($updated), 'Branch details saved.');
    }

    public function updateStatus(UpdateBranchStatusRequest $request, string $branch): JsonResponse
    {
        $updated = $this->branches->setStatus($branch, $request->validated('status'), $request->user());

        return $this->success(new BranchResource($updated), 'Branch status updated successfully.');
    }

    public function destroy(Request $request, string $branch): JsonResponse
    {
        $this->branches->delete($branch, $request->user());

        return $this->deleted('Branch deleted successfully.');
    }
}
