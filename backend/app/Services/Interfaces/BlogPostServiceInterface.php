<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\BlogPost;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;

interface BlogPostServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function trashed(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): BlogPost;

    public function create(array $data, ?UploadedFile $featuredImage, ?UploadedFile $ogImage, ?User $actor): BlogPost;

    public function update(string $uuid, array $data, ?UploadedFile $featuredImage, ?UploadedFile $ogImage, ?User $actor): BlogPost;

    public function delete(string $uuid, ?User $actor): void;

    public function restore(string $uuid, ?User $actor): BlogPost;

    /** @param  string[]  $orderedUuids */
    public function reorder(array $orderedUuids, ?User $actor): void;
}
