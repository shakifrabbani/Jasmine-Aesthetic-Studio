<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\StaffLeave;
use App\Repositories\Interfaces\StaffLeaveRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;

class StaffLeaveRepository extends BaseRepository implements StaffLeaveRepositoryInterface
{
    public function __construct(StaffLeave $model)
    {
        parent::__construct($model);
    }

    public function forStaff(int $staffId): Collection
    {
        return $this->model->newQuery()
            ->where('staff_id', $staffId)
            ->latest('start_date')
            ->get();
    }

    public function findByUuid(string $uuid): ?StaffLeave
    {
        /** @var StaffLeave|null */
        return $this->model->newQuery()->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): StaffLeave
    {
        $leave = $this->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(StaffLeave::class, [$uuid]);

        $leave->update($attributes);

        return $leave->fresh() ?? $leave;
    }
}
