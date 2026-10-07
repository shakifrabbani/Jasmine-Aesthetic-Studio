<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\MediaFolder;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;

interface MediaFolderServiceInterface
{
    /** @return Collection<int, MediaFolder> */
    public function all(): Collection;

    public function find(string $uuid): MediaFolder;

    public function create(array $data, ?User $actor): MediaFolder;

    public function update(string $uuid, array $data, ?User $actor): MediaFolder;

    public function delete(string $uuid, ?User $actor): void;
}
