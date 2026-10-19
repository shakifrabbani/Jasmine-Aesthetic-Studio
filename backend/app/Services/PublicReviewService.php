<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ReviewStatus;
use App\Models\Customer;
use App\Models\Review;
use App\Repositories\Interfaces\CustomerRepositoryInterface;
use App\Repositories\Interfaces\ReviewRepositoryInterface;
use App\Services\Interfaces\PublicReviewServiceInterface;

final class PublicReviewService implements PublicReviewServiceInterface
{
    public function __construct(
        private readonly ReviewRepositoryInterface $reviews,
        private readonly CustomerRepositoryInterface $customers,
    ) {}

    public function submit(array $data): Review
    {
        $customer = $this->findOrCreateCustomer($data['name'], $data['phone']);

        /** @var Review */
        return $this->reviews->create([
            'customer_id' => $customer->id,
            'rating' => $data['rating'],
            'comment' => $data['comment'] ?? null,
            // Never lands on the public site until an admin approves it —
            // see the reviews table migration's own comment.
            'status' => ReviewStatus::Pending->value,
        ]);
    }

    private function findOrCreateCustomer(string $name, string $phone): Customer
    {
        return $this->customers->findOrCreateByPhone($name, $phone);
    }
}
