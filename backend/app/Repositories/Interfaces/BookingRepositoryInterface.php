<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\Booking;
use Illuminate\Database\Eloquent\Collection;

interface BookingRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid): ?Booking;

    public function updateByUuid(string $uuid, array $attributes): Booking;

    public function deleteByUuid(string $uuid): bool;

    /** @return Collection<int, Booking> */
    public function forMonth(int $year, int $month): Collection;

    /** @return Collection<int, Booking> */
    public function forCustomer(int $customerId): Collection;
}
