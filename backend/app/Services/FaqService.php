<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Faq;
use App\Models\User;
use App\Repositories\Interfaces\FaqRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\FaqServiceInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;

final class FaqService implements FaqServiceInterface
{
    public function __construct(
        private readonly FaqRepositoryInterface $repository,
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

    public function find(string $uuid): Faq
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Faq::class, [$uuid]);
    }

    public function create(array $data, ?User $actor): Faq
    {
        $data['display_order'] ??= $this->repository->nextDisplayOrder();

        /** @var Faq $faq */
        $faq = $this->repository->create($data);

        $this->activityLog->log($actor, 'faq.created', "New FAQ \"{$faq->question}\" added", $faq);

        return $faq;
    }

    public function update(string $uuid, array $data, ?User $actor): Faq
    {
        $faq = $this->repository->updateByUuid($uuid, $data);

        $this->activityLog->log($actor, 'faq.updated', "FAQ \"{$faq->question}\" was updated", $faq);

        return $faq;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $faq = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'faq.deleted', "FAQ \"{$faq->question}\" was deleted", $faq);
    }

    public function restore(string $uuid, ?User $actor): Faq
    {
        $this->repository->restoreByUuid($uuid);
        $faq = $this->find($uuid);

        $this->activityLog->log($actor, 'faq.restored', "FAQ \"{$faq->question}\" was restored", $faq);

        return $faq;
    }

    public function reorder(array $orderedUuids, ?User $actor): void
    {
        $this->repository->reorder($orderedUuids);

        $this->activityLog->log($actor, 'faq.reordered', 'FAQs were reordered');
    }
}
