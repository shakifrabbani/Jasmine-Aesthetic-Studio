<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Staff;
use App\Models\User;
use App\Repositories\Interfaces\ServiceRepositoryInterface;
use App\Repositories\Interfaces\StaffRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use App\Services\Interfaces\StaffServiceInterface;
use App\Support\BranchContext;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;

final class StaffService implements StaffServiceInterface
{
    private const string PHOTO_DIRECTORY = 'staff';

    public function __construct(
        private readonly StaffRepositoryInterface $repository,
        private readonly ServiceRepositoryInterface $serviceRepository,
        private readonly FileUploadServiceInterface $fileUpload,
        private readonly ActivityLogServiceInterface $activityLog,
        private readonly BranchContext $branchContext,
    ) {}

    public function list(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginate($perPage);
    }

    public function find(string $uuid): Staff
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Staff::class, [$uuid]);
    }

    public function create(array $data, ?UploadedFile $photo, ?User $actor): Staff
    {
        if ($photo) {
            $data['photo_path'] = $this->fileUpload->uploadImage($photo, self::PHOTO_DIRECTORY);
        }
        // Column is NOT NULL with a DB-level default of 0, but an explicit
        // NULL (left blank in the form) still fails the insert rather than
        // falling back to it — the fallback has to happen here instead.
        $data['display_order'] ??= 0;
        $data['branch_id'] = $this->branchContext->resolveForWrite($data['branch_uuid'] ?? null)->getKey();

        /** @var Staff $staff */
        $staff = $this->repository->create(Arr::except($data, ['photo', 'branch_uuid']));

        $this->activityLog->log($actor, 'staff.created', "New staff member \"{$staff->name}\" added", $staff);

        return $staff->load('branch');
    }

    public function update(string $uuid, array $data, ?UploadedFile $photo, ?User $actor): Staff
    {
        $existing = $this->find($uuid);

        if ($photo) {
            $this->fileUpload->delete($existing->photo_path);
            $data['photo_path'] = $this->fileUpload->uploadImage($photo, self::PHOTO_DIRECTORY);
        }
        $data['display_order'] ??= 0;

        // Only a Super Admin can move a staff member to another branch; a
        // Branch Admin's request is pinned to their own branch regardless.
        if (! empty($data['branch_uuid']) && ! $this->branchContext->isLocked()) {
            $data['branch_id'] = $this->branchContext->resolveForWrite($data['branch_uuid'])->getKey();
        }

        $staff = $this->repository->updateByUuid($uuid, Arr::except($data, ['photo', 'branch_uuid']));

        $this->activityLog->log($actor, 'staff.updated', "Staff member \"{$staff->name}\" was updated", $staff);

        return $staff;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $staff = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'staff.deleted', "Staff member \"{$staff->name}\" was removed", $staff);
    }

    public function syncServices(string $uuid, array $serviceUuids, ?User $actor): Staff
    {
        $staff = $this->find($uuid);
        $serviceIds = $this->serviceRepository->findIdsByUuids($serviceUuids);

        $this->repository->syncServices($this->staffId($uuid), $serviceIds);

        $this->activityLog->log($actor, 'staff.services_updated', "Qualified services updated for \"{$staff->name}\"", $staff);

        return $this->find($uuid);
    }

    public function workingHours(string $uuid): Collection
    {
        return $this->find($uuid)->workingHours;
    }

    public function updateWorkingHours(string $uuid, array $rows, ?User $actor): Collection
    {
        $staff = $this->find($uuid);

        $hours = $this->repository->replaceWorkingHours($this->staffId($uuid), $rows);

        $this->activityLog->log($actor, 'staff.working_hours_updated', "Working hours updated for \"{$staff->name}\"", $staff);

        return $hours;
    }

    /**
     * The repository interface is deliberately uuid-only (see its own
     * docblock) and syncServices()/replaceWorkingHours() need the internal
     * id for the pivot/FK writes — this is the one place that boundary is
     * crossed, via the model already resolved by find().
     */
    private function staffId(string $uuid): int
    {
        return $this->find($uuid)->getKey();
    }
}
