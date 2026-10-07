<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\TestimonialStatus;
use App\Models\Customer;
use App\Models\Testimonial;
use App\Models\User;
use App\Repositories\Interfaces\CustomerRepositoryInterface;
use App\Repositories\Interfaces\TestimonialRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use App\Services\Interfaces\TestimonialServiceInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use RuntimeException;

final class TestimonialService implements TestimonialServiceInterface
{
    private const string IMAGE_DIRECTORY = 'testimonials';

    public function __construct(
        private readonly TestimonialRepositoryInterface $repository,
        private readonly CustomerRepositoryInterface $customerRepository,
        private readonly FileUploadServiceInterface $fileUpload,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function list(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginate($perPage);
    }

    public function trashed(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginateTrashed($perPage);
    }

    public function find(string $uuid): Testimonial
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Testimonial::class, [$uuid]);
    }

    public function create(array $data, ?UploadedFile $image, ?User $actor): Testimonial
    {
        $customer = $this->customerRepository->findByUuid($data['customer_uuid'])
            ?? throw (new ModelNotFoundException)->setModel(Customer::class, [$data['customer_uuid']]);

        $attributes = Arr::except($data, ['customer_uuid']);
        $attributes['customer_id'] = $customer->id;
        $attributes['display_order'] ??= $this->repository->nextDisplayOrder();

        if ($image) {
            $attributes['image_path'] = $this->fileUpload->uploadImage($image, self::IMAGE_DIRECTORY);
        }

        /** @var Testimonial $testimonial */
        $testimonial = $this->repository->create($attributes);
        $testimonial = $this->find($testimonial->uuid);

        $this->activityLog->log($actor, 'testimonial.created', "New testimonial added for \"{$customer->name}\"", $testimonial);

        return $testimonial;
    }

    public function update(string $uuid, array $data, ?UploadedFile $image, ?User $actor): Testimonial
    {
        $existing = $this->find($uuid);
        $attributes = Arr::except($data, ['customer_uuid']);

        if (! empty($data['customer_uuid'])) {
            $customer = $this->customerRepository->findByUuid($data['customer_uuid'])
                ?? throw (new ModelNotFoundException)->setModel(Customer::class, [$data['customer_uuid']]);
            $attributes['customer_id'] = $customer->id;
        }

        if ($image) {
            $this->fileUpload->delete($existing->image_path);
            $attributes['image_path'] = $this->fileUpload->uploadImage($image, self::IMAGE_DIRECTORY);
        }

        $testimonial = $this->repository->updateByUuid($uuid, $attributes);

        $this->activityLog->log($actor, 'testimonial.updated', 'Testimonial was updated', $testimonial);

        return $testimonial;
    }

    public function updateStatus(string $uuid, string $status, ?User $actor): Testimonial
    {
        $testimonial = $this->repository->updateByUuid($uuid, ['status' => $status]);

        $this->activityLog->log($actor, 'testimonial.'.$status, "Testimonial {$status}", $testimonial);

        return $testimonial;
    }

    public function publish(string $uuid, ?User $actor): Testimonial
    {
        $testimonial = $this->find($uuid);

        if ($testimonial->status !== TestimonialStatus::Approved) {
            throw new RuntimeException('Only an approved testimonial can be published.');
        }

        $testimonial = $this->repository->updateByUuid($uuid, ['is_published' => true]);

        $this->activityLog->log($actor, 'testimonial.published', 'Testimonial was published', $testimonial);

        return $testimonial;
    }

    public function unpublish(string $uuid, ?User $actor): Testimonial
    {
        $testimonial = $this->repository->updateByUuid($uuid, ['is_published' => false]);

        $this->activityLog->log($actor, 'testimonial.unpublished', 'Testimonial was unpublished', $testimonial);

        return $testimonial;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $testimonial = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'testimonial.deleted', 'Testimonial was deleted', $testimonial);
    }

    public function restore(string $uuid, ?User $actor): Testimonial
    {
        $this->repository->restoreByUuid($uuid);
        $testimonial = $this->find($uuid);

        $this->activityLog->log($actor, 'testimonial.restored', 'Testimonial was restored', $testimonial);

        return $testimonial;
    }

    public function reorder(array $orderedUuids, ?User $actor): void
    {
        $this->repository->reorder($orderedUuids);

        $this->activityLog->log($actor, 'testimonial.reordered', 'Testimonials were reordered');
    }
}
