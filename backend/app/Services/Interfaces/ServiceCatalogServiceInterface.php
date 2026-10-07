<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Service;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;

interface ServiceCatalogServiceInterface
{
    /**
     * The branch in context's menu (salon items at its prices + its own), or
     * the salon menu when $salonOnly or no branch is in context.
     */
    public function list(int $perPage = 15, bool $salonOnly = false, bool $includeHidden = false): LengthAwarePaginator;

    public function trashed(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): Service;

    public function create(array $data, ?UploadedFile $image, ?User $actor): Service;

    public function update(string $uuid, array $data, ?UploadedFile $image, ?User $actor): Service;

    public function delete(string $uuid, ?User $actor): void;

    public function restore(string $uuid, ?User $actor): Service;

    /**
     * @param  string[]  $uuids
     * @return int number of services deleted
     */
    public function bulkDelete(array $uuids, ?User $actor): int;

    /**
     * @param  string[]  $uuids
     * @return int number of services updated
     */
    public function bulkUpdateStatus(array $uuids, string $status, ?User $actor): int;

    /** @return string[] */
    public function categories(): array;
}
