<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\FeatureItem;
use App\Models\User;
use App\Repositories\Interfaces\FeatureItemRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\FeatureItemServiceInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;

final class FeatureItemService implements FeatureItemServiceInterface
{
    public function __construct(
        private readonly FeatureItemRepositoryInterface $repository,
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

    public function find(string $uuid): FeatureItem
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(FeatureItem::class, [$uuid]);
    }

    public function create(array $data, ?User $actor): FeatureItem
    {
        $data['display_order'] ??= $this->repository->nextDisplayOrder($data['group']);

        /** @var FeatureItem $item */
        $item = $this->repository->create($data);

        $this->activityLog->log($actor, 'feature_item.created', "New feature \"{$item->title}\" added", $item);

        return $item;
    }

    public function update(string $uuid, array $data, ?User $actor): FeatureItem
    {
        $item = $this->repository->updateByUuid($uuid, $data);

        $this->activityLog->log($actor, 'feature_item.updated', "Feature \"{$item->title}\" was updated", $item);

        return $item;
    }

    public function updateStatus(string $uuid, string $status, ?User $actor): FeatureItem
    {
        $item = $this->repository->updateByUuid($uuid, ['status' => $status]);

        $this->activityLog->log($actor, 'feature_item.'.$status, "Feature {$status}", $item);

        return $item;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $item = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'feature_item.deleted', "Feature \"{$item->title}\" was deleted", $item);
    }

    public function restore(string $uuid, ?User $actor): FeatureItem
    {
        $this->repository->restoreByUuid($uuid);
        $item = $this->find($uuid);

        $this->activityLog->log($actor, 'feature_item.restored', "Feature \"{$item->title}\" was restored", $item);

        return $item;
    }

    public function reorder(array $orderedUuids, ?User $actor): void
    {
        $this->repository->reorder($orderedUuids);

        $this->activityLog->log($actor, 'feature_item.reordered', 'Features were reordered');
    }

    public function activeOrderedByGroup(string $group): Collection
    {
        return $this->repository->activeOrderedByGroup($group);
    }
}
