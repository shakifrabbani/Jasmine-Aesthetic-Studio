<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\Customer;
use Illuminate\Support\Collection;

interface CustomerRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid): ?Customer;

    /** The client with this phone number, however it's formatted (App\Support\Phone) — phone is the one field always collected, email isn't. */
    public function findByPhone(string $phone): ?Customer;

    /**
     * The client with this number, or a new one created for it — safe when
     * two tills/bookings do this at once (the unique phone key decides, and
     * the loser reads the winner's row). An existing client's details are
     * never overwritten from here.
     */
    public function findOrCreateByPhone(string $name, string $phone, ?string $email = null): Customer;

    public function updateByUuid(string $uuid, array $attributes): Customer;

    public function deleteByUuid(string $uuid): bool;

    /** Every customer matching the current search/filter query string, unpaginated — for CSV export. */
    public function allMatching(): Collection;
}
