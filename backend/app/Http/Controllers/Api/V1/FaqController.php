<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Faq\ReorderFaqRequest;
use App\Http\Requests\Faq\StoreFaqRequest;
use App\Http\Requests\Faq\UpdateFaqRequest;
use App\Http\Resources\FaqResource;
use App\Models\Faq;
use App\Services\Interfaces\FaqServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FaqController extends Controller
{
    public function __construct(private readonly FaqServiceInterface $faqs) {}

    public function index(): JsonResponse
    {
        $this->authorize('viewAny', Faq::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(FaqResource::collection($this->faqs->list($perPage)), 'FAQs retrieved successfully.');
    }

    public function trashed(): JsonResponse
    {
        $this->authorize('viewAny', Faq::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(FaqResource::collection($this->faqs->trashed($perPage)), 'Trashed FAQs retrieved successfully.');
    }

    public function show(string $faq): JsonResponse
    {
        $found = $this->faqs->find($faq);
        $this->authorize('view', $found);

        return $this->success(new FaqResource($found), 'FAQ retrieved successfully.');
    }

    public function store(StoreFaqRequest $request): JsonResponse
    {
        $this->authorize('create', Faq::class);
        $faq = $this->faqs->create($request->validated(), $request->user());

        return $this->created(new FaqResource($faq), 'FAQ created successfully.');
    }

    public function update(UpdateFaqRequest $request, string $faq): JsonResponse
    {
        $this->authorize('update', $this->faqs->find($faq));
        $updated = $this->faqs->update($faq, $request->validated(), $request->user());

        return $this->success(new FaqResource($updated), 'FAQ updated successfully.');
    }

    public function destroy(Request $request, string $faq): JsonResponse
    {
        $this->authorize('delete', $this->faqs->find($faq));
        $this->faqs->delete($faq, $request->user());

        return $this->deleted('FAQ deleted successfully.');
    }

    public function restore(Request $request, string $faq): JsonResponse
    {
        $this->authorize('restore', Faq::class);
        $restored = $this->faqs->restore($faq, $request->user());

        return $this->success(new FaqResource($restored), 'FAQ restored successfully.');
    }

    public function reorder(ReorderFaqRequest $request): JsonResponse
    {
        $this->authorize('update', Faq::class);
        $this->faqs->reorder($request->validated('uuids'), $request->user());

        return $this->success(null, 'FAQs reordered successfully.');
    }
}
