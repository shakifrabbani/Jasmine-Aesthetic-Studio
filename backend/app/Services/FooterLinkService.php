<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\FooterLink;
use App\Models\User;
use App\Repositories\Interfaces\FooterLinkRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\FooterLinkServiceInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;

final class FooterLinkService implements FooterLinkServiceInterface
{
    public function __construct(
        private readonly FooterLinkRepositoryInterface $repository,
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

    public function find(string $uuid): FooterLink
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(FooterLink::class, [$uuid]);
    }

    public function create(array $data, ?User $actor): FooterLink
    {
        $data['display_order'] ??= $this->repository->nextDisplayOrder($data['group']);

        /** @var FooterLink $link */
        $link = $this->repository->create($data);

        $this->activityLog->log($actor, 'footer_link.created', "New footer link \"{$link->label}\" added", $link);

        return $link;
    }

    public function update(string $uuid, array $data, ?User $actor): FooterLink
    {
        $link = $this->repository->updateByUuid($uuid, $data);

        $this->activityLog->log($actor, 'footer_link.updated', "Footer link \"{$link->label}\" was updated", $link);

        return $link;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $link = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'footer_link.deleted', "Footer link \"{$link->label}\" was deleted", $link);
    }

    public function restore(string $uuid, ?User $actor): FooterLink
    {
        $this->repository->restoreByUuid($uuid);
        $link = $this->find($uuid);

        $this->activityLog->log($actor, 'footer_link.restored', "Footer link \"{$link->label}\" was restored", $link);

        return $link;
    }

    public function reorder(array $orderedUuids, ?User $actor): void
    {
        $this->repository->reorder($orderedUuids);

        $this->activityLog->log($actor, 'footer_link.reordered', 'Footer links were reordered');
    }

    public function orderedByGroup(string $group): Collection
    {
        return $this->repository->orderedByGroup($group);
    }
}
