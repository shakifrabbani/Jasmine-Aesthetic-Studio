<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Expense;
use App\Models\User;
use App\Repositories\Interfaces\ExpenseRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\ExpenseServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use App\Support\BranchContext;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;

final class ExpenseService implements ExpenseServiceInterface
{
    private const string RECEIPT_DIRECTORY = 'expenses/receipts';

    public function __construct(
        private readonly ExpenseRepositoryInterface $repository,
        private readonly FileUploadServiceInterface $fileUpload,
        private readonly ActivityLogServiceInterface $activityLog,
        private readonly BranchContext $branchContext,
    ) {}

    public function list(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginate($perPage);
    }

    public function trashed(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginateTrashed($perPage);
    }

    public function find(string $uuid): Expense
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Expense::class, [$uuid]);
    }

    public function create(array $data, ?UploadedFile $receipt, ?User $actor): Expense
    {
        if ($receipt) {
            $data['receipt_path'] = $this->fileUpload->uploadFile($receipt, self::RECEIPT_DIRECTORY);
        }

        $data['created_by'] = $actor?->id;
        $data['branch_id'] = $this->branchContext->resolveForWrite($data['branch_uuid'] ?? null)->getKey();

        /** @var Expense $expense */
        $expense = $this->repository->create(Arr::except($data, ['receipt', 'branch_uuid']));

        $this->activityLog->log($actor, 'expense.created', "New expense \"{$expense->title}\" logged", $expense);

        return $expense->load(['branch', 'createdBy:id,name']);
    }

    public function update(string $uuid, array $data, ?UploadedFile $receipt, ?User $actor): Expense
    {
        $existing = $this->find($uuid);

        if ($receipt) {
            $this->fileUpload->delete($existing->receipt_path);
            $data['receipt_path'] = $this->fileUpload->uploadFile($receipt, self::RECEIPT_DIRECTORY);
        }

        // An expense stays with the branch it was logged against.
        $expense = $this->repository->updateByUuid($uuid, Arr::except($data, ['receipt', 'branch_uuid', 'branch_id']));

        $this->activityLog->log($actor, 'expense.updated', "Expense \"{$expense->title}\" was updated", $expense);

        return $expense;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $expense = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'expense.deleted', "Expense \"{$expense->title}\" was deleted", $expense);
    }

    public function restore(string $uuid, ?User $actor): Expense
    {
        $this->repository->restoreByUuid($uuid);
        $expense = $this->find($uuid);

        $this->activityLog->log($actor, 'expense.restored', "Expense \"{$expense->title}\" was restored", $expense);

        return $expense;
    }

    public function totalMatching(): float
    {
        return $this->repository->totalMatching();
    }
}
