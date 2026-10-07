<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Expense;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;

interface ExpenseServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function trashed(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): Expense;

    public function create(array $data, ?UploadedFile $receipt, ?User $actor): Expense;

    public function update(string $uuid, array $data, ?UploadedFile $receipt, ?User $actor): Expense;

    public function delete(string $uuid, ?User $actor): void;

    public function restore(string $uuid, ?User $actor): Expense;

    /** Sum matching the current search/filter/date-range query string — for the Expense Report and Profit/Loss Report. */
    public function totalMatching(): float;
}
