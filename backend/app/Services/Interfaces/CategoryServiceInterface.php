<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Category;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;

interface CategoryServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): Category;

    public function create(array $data, ?UploadedFile $image, ?User $actor): Category;

    public function update(string $uuid, array $data, ?UploadedFile $image, ?User $actor): Category;

    public function delete(string $uuid, ?User $actor): void;

    /**
     * @param  string[]  $uuids
     * @return int number of categories deleted
     */
    public function bulkDelete(array $uuids, ?User $actor): int;

    /**
     * Publish / draft / archive several categories at once — what every menu shows follows it.
     *
     * @param  string[]  $uuids
     * @return int number of categories changed
     */
    public function bulkUpdateStatus(array $uuids, string $status, ?User $actor): int;
}
