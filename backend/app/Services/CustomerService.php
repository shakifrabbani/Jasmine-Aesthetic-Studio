<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Customer;
use App\Models\User;
use App\Repositories\Interfaces\CustomerRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\CustomerServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use InvalidArgumentException;

final class CustomerService implements CustomerServiceInterface
{
    private const string PHOTO_DIRECTORY = 'customers';

    public function __construct(
        private readonly CustomerRepositoryInterface $repository,
        private readonly FileUploadServiceInterface $fileUpload,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function list(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginate($perPage);
    }

    public function find(string $uuid): Customer
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Customer::class, [$uuid]);
    }

    public function create(array $data, ?UploadedFile $profileImage, ?User $actor): Customer
    {
        if ($profileImage) {
            $data['profile_image_path'] = $this->fileUpload->uploadImage($profileImage, self::PHOTO_DIRECTORY);
        }

        /** @var Customer $customer */
        $customer = $this->repository->create(Arr::except($data, ['profile_image']));

        $this->activityLog->log($actor, 'customer.created', "New customer \"{$customer->name}\" registered", $customer);

        return $customer;
    }

    public function update(string $uuid, array $data, ?UploadedFile $profileImage, ?User $actor): Customer
    {
        $existing = $this->find($uuid);

        if ($profileImage) {
            $this->fileUpload->delete($existing->profile_image_path);
            $data['profile_image_path'] = $this->fileUpload->uploadImage($profileImage, self::PHOTO_DIRECTORY);
        }

        $customer = $this->repository->updateByUuid($uuid, Arr::except($data, ['profile_image']));

        $this->activityLog->log($actor, 'customer.updated', "Customer \"{$customer->name}\" was updated", $customer);

        return $customer;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $customer = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'customer.deleted', "Customer \"{$customer->name}\" was deleted", $customer);
    }

    public function adjustRewardPoints(string $uuid, int $delta, string $reason, ?User $actor): Customer
    {
        $customer = $this->find($uuid);
        $newBalance = $customer->reward_points + $delta;

        if ($newBalance < 0) {
            throw new InvalidArgumentException('This adjustment would take the points balance negative.');
        }

        $customer = $this->repository->updateByUuid($uuid, ['reward_points' => $newBalance]);

        $direction = $delta >= 0 ? 'added to' : 'deducted from';
        $this->activityLog->log(
            $actor,
            'customer.points_adjusted',
            abs($delta)." points {$direction} \"{$customer->name}\"'s balance ({$reason})",
            $customer,
        );

        return $customer;
    }

    public function allForExport(): Collection
    {
        return $this->repository->allMatching();
    }
}
