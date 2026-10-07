<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\Invoice;
use Illuminate\Pagination\LengthAwarePaginator;

interface InvoiceRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid, bool $withTrashed = false): ?Invoice;

    public function updateByUuid(string $uuid, array $attributes): Invoice;

    public function deleteByUuid(string $uuid): bool;

    public function restoreByUuid(string $uuid): bool;

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator;

    /** Highest numeric sequence already used for the given year, 0 if none — see InvoiceService::nextInvoiceNumber(). */
    public function maxSequenceForPrefix(string $prefix): int;
}
