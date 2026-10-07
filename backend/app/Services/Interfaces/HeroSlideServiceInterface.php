<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\HeroSlide;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;

interface HeroSlideServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function trashed(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): HeroSlide;

    public function create(array $data, ?UploadedFile $heroImage, ?UploadedFile $backgroundImage, ?User $actor): HeroSlide;

    public function update(string $uuid, array $data, ?UploadedFile $heroImage, ?UploadedFile $backgroundImage, ?User $actor): HeroSlide;

    public function updateStatus(string $uuid, string $status, ?User $actor): HeroSlide;

    public function delete(string $uuid, ?User $actor): void;

    public function restore(string $uuid, ?User $actor): HeroSlide;

    /** @param  string[]  $orderedUuids */
    public function reorder(array $orderedUuids, ?User $actor): void;

    /** Active slides in display order — for the public "home" endpoint. */
    public function activeOrdered(): Collection;
}
