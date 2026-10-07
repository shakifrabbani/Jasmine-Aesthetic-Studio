<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Offer;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;

interface OfferServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function trashed(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): Offer;

    public function create(array $data, ?UploadedFile $banner, ?UploadedFile $thumbnail, ?User $actor): Offer;

    public function update(string $uuid, array $data, ?UploadedFile $banner, ?UploadedFile $thumbnail, ?User $actor): Offer;

    public function delete(string $uuid, ?User $actor): void;

    public function restore(string $uuid, ?User $actor): Offer;

    public function duplicate(string $uuid, ?User $actor): Offer;

    public function activate(string $uuid, ?User $actor): Offer;

    public function deactivate(string $uuid, ?User $actor): Offer;
}
