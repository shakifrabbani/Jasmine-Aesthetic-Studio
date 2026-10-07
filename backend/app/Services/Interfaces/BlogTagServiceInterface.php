<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\BlogTag;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

interface BlogTagServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    /** @return Collection<int, BlogTag> */
    public function all(): Collection;

    public function find(string $uuid): BlogTag;

    public function create(array $data, ?User $actor): BlogTag;

    /** Creates the tag if a matching name doesn't already exist — used by the post form's "type to create" tag input. */
    public function findOrCreateByName(string $name): BlogTag;

    public function update(string $uuid, array $data, ?User $actor): BlogTag;

    public function delete(string $uuid, ?User $actor): void;
}
