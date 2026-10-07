<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Staff;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;

interface StaffServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): Staff;

    public function create(array $data, ?UploadedFile $photo, ?User $actor): Staff;

    public function update(string $uuid, array $data, ?UploadedFile $photo, ?User $actor): Staff;

    public function delete(string $uuid, ?User $actor): void;

    /** @param  string[]  $serviceUuids  The staff member's full qualification list — this replaces it, not appends. */
    public function syncServices(string $uuid, array $serviceUuids, ?User $actor): Staff;

    /** @return Collection<int, \App\Models\StaffWorkingHour> */
    public function workingHours(string $uuid): Collection;

    /**
     * @param  array<int, array<string, mixed>>  $rows  Full weekly schedule —
     *   replaces every existing row for this staff member, not a partial patch.
     * @return Collection<int, \App\Models\StaffWorkingHour>
     */
    public function updateWorkingHours(string $uuid, array $rows, ?User $actor): Collection;
}
