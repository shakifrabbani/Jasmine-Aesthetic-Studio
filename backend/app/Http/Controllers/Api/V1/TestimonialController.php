<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Testimonial\ReorderTestimonialRequest;
use App\Http\Requests\Testimonial\StoreTestimonialRequest;
use App\Http\Requests\Testimonial\UpdateTestimonialRequest;
use App\Http\Requests\Testimonial\UpdateTestimonialStatusRequest;
use App\Http\Resources\TestimonialResource;
use App\Services\Interfaces\TestimonialServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

/**
 * The update route is PUT, but a client replacing the image must send it as
 * POST with a `_method=PUT` field (Laravel's method-spoofing) — same trick
 * as ServiceController/GalleryController.
 */
class TestimonialController extends Controller
{
    public function __construct(private readonly TestimonialServiceInterface $testimonials) {}

    public function index(): JsonResponse
    {
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(TestimonialResource::collection($this->testimonials->list($perPage)), 'Testimonials retrieved successfully.');
    }

    public function trashed(): JsonResponse
    {
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(TestimonialResource::collection($this->testimonials->trashed($perPage)), 'Trashed testimonials retrieved successfully.');
    }

    public function show(string $testimonial): JsonResponse
    {
        return $this->success(new TestimonialResource($this->testimonials->find($testimonial)), 'Testimonial retrieved successfully.');
    }

    public function store(StoreTestimonialRequest $request): JsonResponse
    {
        $testimonial = $this->testimonials->create(
            $request->safe()->except('image'),
            $request->file('image'),
            $request->user(),
        );

        return $this->created(new TestimonialResource($testimonial), 'Testimonial added successfully.');
    }

    public function update(UpdateTestimonialRequest $request, string $testimonial): JsonResponse
    {
        $updated = $this->testimonials->update(
            $testimonial,
            $request->safe()->except('image'),
            $request->file('image'),
            $request->user(),
        );

        return $this->success(new TestimonialResource($updated), 'Testimonial updated successfully.');
    }

    public function updateStatus(UpdateTestimonialStatusRequest $request, string $testimonial): JsonResponse
    {
        $updated = $this->testimonials->updateStatus($testimonial, $request->validated('status'), $request->user());

        return $this->success(new TestimonialResource($updated), 'Testimonial status updated successfully.');
    }

    public function publish(Request $request, string $testimonial): JsonResponse
    {
        try {
            $updated = $this->testimonials->publish($testimonial, $request->user());
        } catch (RuntimeException $e) {
            return $this->error($e->getMessage(), 422);
        }

        return $this->success(new TestimonialResource($updated), 'Testimonial published successfully.');
    }

    public function unpublish(Request $request, string $testimonial): JsonResponse
    {
        $updated = $this->testimonials->unpublish($testimonial, $request->user());

        return $this->success(new TestimonialResource($updated), 'Testimonial unpublished successfully.');
    }

    public function destroy(Request $request, string $testimonial): JsonResponse
    {
        $this->testimonials->delete($testimonial, $request->user());

        return $this->deleted('Testimonial deleted successfully.');
    }

    public function restore(Request $request, string $testimonial): JsonResponse
    {
        $restored = $this->testimonials->restore($testimonial, $request->user());

        return $this->success(new TestimonialResource($restored), 'Testimonial restored successfully.');
    }

    public function reorder(ReorderTestimonialRequest $request): JsonResponse
    {
        $this->testimonials->reorder($request->validated('uuids'), $request->user());

        return $this->success(null, 'Testimonials reordered successfully.');
    }
}
