<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Review;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

interface ReviewServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function trashed(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): Review;

    /** @return Collection<int, Review> */
    public function listForCustomer(string $customerUuid): Collection;

    public function updateStatus(string $reviewUuid, string $status, ?User $actor): Review;

    public function hide(string $reviewUuid, ?User $actor): Review;

    public function reply(string $reviewUuid, string $reply, ?User $actor): Review;

    public function delete(string $reviewUuid, ?User $actor): void;

    public function restore(string $reviewUuid, ?User $actor): Review;
}
