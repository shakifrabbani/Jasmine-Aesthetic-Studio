<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\BlogTag;

interface BlogTagRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid): ?BlogTag;

    public function updateByUuid(string $uuid, array $attributes): BlogTag;

    public function deleteByUuid(string $uuid): bool;

    public function slugExists(string $slug, ?string $exceptUuid = null): bool;

    /** @param  string[]  $uuids */
    public function findManyByUuids(array $uuids): array;
}
