<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\FooterLink\ReorderFooterLinkRequest;
use App\Http\Requests\FooterLink\StoreFooterLinkRequest;
use App\Http\Requests\FooterLink\UpdateFooterLinkRequest;
use App\Http\Resources\FooterLinkResource;
use App\Models\FooterLink;
use App\Services\Interfaces\FooterLinkServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** ?filter[group]=quick_links|services_links on index separates the two footer link lists. */
class FooterLinkController extends Controller
{
    public function __construct(private readonly FooterLinkServiceInterface $footerLinks) {}

    public function index(): JsonResponse
    {
        $this->authorize('viewAny', FooterLink::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(FooterLinkResource::collection($this->footerLinks->list($perPage)), 'Footer links retrieved successfully.');
    }

    public function trashed(): JsonResponse
    {
        $this->authorize('viewAny', FooterLink::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(FooterLinkResource::collection($this->footerLinks->trashed($perPage)), 'Trashed footer links retrieved successfully.');
    }

    public function show(string $footerLink): JsonResponse
    {
        $found = $this->footerLinks->find($footerLink);
        $this->authorize('view', $found);

        return $this->success(new FooterLinkResource($found), 'Footer link retrieved successfully.');
    }

    public function store(StoreFooterLinkRequest $request): JsonResponse
    {
        $this->authorize('create', FooterLink::class);
        $link = $this->footerLinks->create($request->validated(), $request->user());

        return $this->created(new FooterLinkResource($link), 'Footer link created successfully.');
    }

    public function update(UpdateFooterLinkRequest $request, string $footerLink): JsonResponse
    {
        $this->authorize('update', $this->footerLinks->find($footerLink));
        $updated = $this->footerLinks->update($footerLink, $request->validated(), $request->user());

        return $this->success(new FooterLinkResource($updated), 'Footer link updated successfully.');
    }

    public function destroy(Request $request, string $footerLink): JsonResponse
    {
        $this->authorize('delete', $this->footerLinks->find($footerLink));
        $this->footerLinks->delete($footerLink, $request->user());

        return $this->deleted('Footer link deleted successfully.');
    }

    public function restore(Request $request, string $footerLink): JsonResponse
    {
        $this->authorize('restore', FooterLink::class);
        $restored = $this->footerLinks->restore($footerLink, $request->user());

        return $this->success(new FooterLinkResource($restored), 'Footer link restored successfully.');
    }

    public function reorder(ReorderFooterLinkRequest $request): JsonResponse
    {
        $this->authorize('update', FooterLink::class);
        $this->footerLinks->reorder($request->validated('uuids'), $request->user());

        return $this->success(null, 'Footer links reordered successfully.');
    }
}
