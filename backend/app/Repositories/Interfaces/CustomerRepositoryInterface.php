<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\Customer;
use Illuminate\Support\Collection;

interface CustomerRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid): ?Customer;

    /** First match by phone — the guest-booking flow's find-or-create key (phone is the one field always collected, email isn't). */
    public function findByPhone(string $phone): ?Customer;

    public function updateByUuid(string $uuid, array $attributes): Customer;

    public function deleteByUuid(string $uuid): bool;

    /** Every customer matching the current search/filter query string, unpaginated — for CSV export. */
    public function allMatching(): Collection;
}
