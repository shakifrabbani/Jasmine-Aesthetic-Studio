<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\MediaFolder;
use Illuminate\Database\Eloquent\Collection;

interface MediaFolderRepositoryInterface extends BaseRepositoryInterface
{
    /** @return Collection<int, MediaFolder> */
    public function allWithCounts(): Collection;

    public function findByUuid(string $uuid): ?MediaFolder;

    public function updateByUuid(string $uuid, array $attributes): MediaFolder;

    public function deleteByUuid(string $uuid): bool;
}
