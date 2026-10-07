<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Faq;
use App\Models\User;
use Illuminate\Pagination\LengthAwarePaginator;

interface FaqServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function trashed(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): Faq;

    public function create(array $data, ?User $actor): Faq;

    public function update(string $uuid, array $data, ?User $actor): Faq;

    public function delete(string $uuid, ?User $actor): void;

    public function restore(string $uuid, ?User $actor): Faq;

    /** @param  string[]  $orderedUuids */
    public function reorder(array $orderedUuids, ?User $actor): void;
}
