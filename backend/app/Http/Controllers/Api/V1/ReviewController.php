<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\ReplyReviewRequest;
use App\Http\Requests\Customer\UpdateReviewStatusRequest;
use App\Http\Resources\ReviewResource;
use App\Services\Interfaces\ReviewServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReviewController extends Controller
{
    public function __construct(private readonly ReviewServiceInterface $reviews) {}

    /** Standalone, filterable listing — GET /reviews. */
    public function index(): JsonResponse
    {
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(ReviewResource::collection($this->reviews->list($perPage)), 'Reviews retrieved successfully.');
    }

    public function trashed(): JsonResponse
    {
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(ReviewResource::collection($this->reviews->trashed($perPage)), 'Trashed reviews retrieved successfully.');
    }

    /** Nested under a known customer — GET /customers/{customer}/reviews. */
    public function forCustomer(string $customer): JsonResponse
    {
        return $this->success(
            ReviewResource::collection($this->reviews->listForCustomer($customer)),
            'Reviews retrieved successfully.',
        );
    }

    public function updateStatus(UpdateReviewStatusRequest $request, string $review): JsonResponse
    {
        $updated = $this->reviews->updateStatus($review, $request->validated('status'), $request->user());

        return $this->success(new ReviewResource($updated), 'Review status updated successfully.');
    }

    public function hide(Request $request, string $review): JsonResponse
    {
        $updated = $this->reviews->hide($review, $request->user());

        return $this->success(new ReviewResource($updated), 'Review hidden successfully.');
    }

    public function reply(ReplyReviewRequest $request, string $review): JsonResponse
    {
        $updated = $this->reviews->reply($review, $request->validated('admin_reply'), $request->user());

        return $this->success(new ReviewResource($updated), 'Reply posted successfully.');
    }

    public function destroy(Request $request, string $review): JsonResponse
    {
        $this->reviews->delete($review, $request->user());

        return $this->deleted('Review deleted successfully.');
    }

    public function restore(Request $request, string $review): JsonResponse
    {
        $restored = $this->reviews->restore($review, $request->user());

        return $this->success(new ReviewResource($restored), 'Review restored successfully.');
    }
}
