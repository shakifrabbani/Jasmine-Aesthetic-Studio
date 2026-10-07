<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Public\StorePublicReviewRequest;
use App\Services\Interfaces\PublicReviewServiceInterface;
use Illuminate\Http\JsonResponse;

/**
 * The one deliberate exception to "public/* never mutates anything"
 * (PublicController's own docblock) — a guest review submission. Kept as its
 * own controller for the same reason PublicAppointmentController is split
 * out from PublicController.
 */
class PublicReviewController extends Controller
{
    public function __construct(private readonly PublicReviewServiceInterface $reviews) {}

    public function store(StorePublicReviewRequest $request): JsonResponse
    {
        $this->reviews->submit($request->validated());

        return $this->created(null, 'Thanks for your review — it\'ll appear once approved.');
    }
}
