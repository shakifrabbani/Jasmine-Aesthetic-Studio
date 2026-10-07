<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Testimonial;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;

interface TestimonialServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function trashed(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): Testimonial;

    public function create(array $data, ?UploadedFile $image, ?User $actor): Testimonial;

    public function update(string $uuid, array $data, ?UploadedFile $image, ?User $actor): Testimonial;

    public function updateStatus(string $uuid, string $status, ?User $actor): Testimonial;

    public function publish(string $uuid, ?User $actor): Testimonial;

    public function unpublish(string $uuid, ?User $actor): Testimonial;

    public function delete(string $uuid, ?User $actor): void;

    public function restore(string $uuid, ?User $actor): Testimonial;

    /** @param  string[]  $orderedUuids */
    public function reorder(array $orderedUuids, ?User $actor): void;
}
