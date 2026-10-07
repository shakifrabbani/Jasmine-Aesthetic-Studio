<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Customer;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;

interface CustomerServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): Customer;

    public function create(array $data, ?UploadedFile $profileImage, ?User $actor): Customer;

    public function update(string $uuid, array $data, ?UploadedFile $profileImage, ?User $actor): Customer;

    public function delete(string $uuid, ?User $actor): void;

    /**
     * @throws \InvalidArgumentException if the adjustment would take the
     *         balance negative
     */
    public function adjustRewardPoints(string $uuid, int $delta, string $reason, ?User $actor): Customer;

    /** Every customer matching the current list filters, for CSV export. */
    public function allForExport(): Collection;
}
