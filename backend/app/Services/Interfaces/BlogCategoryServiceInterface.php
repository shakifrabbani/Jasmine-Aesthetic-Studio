<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\BlogCategory;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;

interface BlogCategoryServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function trashed(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): BlogCategory;

    public function create(array $data, ?UploadedFile $image, ?User $actor): BlogCategory;

    public function update(string $uuid, array $data, ?UploadedFile $image, ?User $actor): BlogCategory;

    public function delete(string $uuid, ?User $actor): void;

    public function restore(string $uuid, ?User $actor): BlogCategory;
}
