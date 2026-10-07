<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\Expense;
use Illuminate\Pagination\LengthAwarePaginator;

interface ExpenseRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid, bool $withTrashed = false): ?Expense;

    public function updateByUuid(string $uuid, array $attributes): Expense;

    public function deleteByUuid(string $uuid): bool;

    public function restoreByUuid(string $uuid): bool;

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator;

    /** Sum of amount for whatever filters/date-range are currently applied — used by the Expense Report and Profit/Loss Report. */
    public function totalMatching(): float;
}
