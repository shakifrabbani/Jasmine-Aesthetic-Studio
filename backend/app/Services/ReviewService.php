<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ReviewStatus;
use App\Models\Customer;
use App\Models\Review;
use App\Models\User;
use App\Repositories\Interfaces\CustomerRepositoryInterface;
use App\Repositories\Interfaces\ReviewRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\ReviewServiceInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;

final class ReviewService implements ReviewServiceInterface
{
    public function __construct(
        private readonly ReviewRepositoryInterface $repository,
        private readonly CustomerRepositoryInterface $customerRepository,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function list(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginate($perPage);
    }

    public function trashed(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginateTrashed($perPage);
    }

    public function find(string $uuid): Review
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Review::class, [$uuid]);
    }

    public function listForCustomer(string $customerUuid): Collection
    {
        $customer = $this->customerRepository->findByUuid($customerUuid)
            ?? throw (new ModelNotFoundException)->setModel(Customer::class, [$customerUuid]);

        return $this->repository->forCustomer($customer->id);
    }

    public function updateStatus(string $reviewUuid, string $status, ?User $actor): Review
    {
        $review = $this->repository->updateByUuid($reviewUuid, ['status' => $status]);

        $this->activityLog->log($actor, 'review.'.$status, "Review {$status}", $review);

        return $review;
    }

    public function hide(string $reviewUuid, ?User $actor): Review
    {
        $review = $this->repository->updateByUuid($reviewUuid, ['status' => ReviewStatus::Hidden->value]);

        $this->activityLog->log($actor, 'review.hidden', 'Review hidden from public listing', $review);

        return $review;
    }

    public function reply(string $reviewUuid, string $reply, ?User $actor): Review
    {
        $review = $this->repository->updateByUuid($reviewUuid, [
            'admin_reply' => $reply,
            'replied_at' => Carbon::now(),
        ]);

        $this->activityLog->log($actor, 'review.replied', 'Admin replied to a review', $review);

        return $review;
    }

    public function delete(string $reviewUuid, ?User $actor): void
    {
        // An unknown review answers 404 and logs nothing (QA 2026-12-02: it answered 'deleted').
        $this->find($reviewUuid);
        $this->activityLog->log($actor, 'review.deleted', 'Review deleted');
        $this->repository->deleteByUuid($reviewUuid);
    }

    public function restore(string $reviewUuid, ?User $actor): Review
    {
        $this->repository->restoreByUuid($reviewUuid);
        $review = $this->find($reviewUuid);

        $this->activityLog->log($actor, 'review.restored', 'Review restored', $review);

        return $review;
    }
}
