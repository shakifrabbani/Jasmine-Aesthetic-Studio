<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\Staff;
use App\Models\StaffWorkingHour;
use App\Repositories\Interfaces\StaffRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class StaffRepository extends BaseRepository implements StaffRepositoryInterface
{
    protected array $searchable = ['name', 'email', 'designation', 'specialization'];

    protected array $filterable = ['status', 'designation'];

    protected array $sortable = ['name', 'hired_at', 'experience_years', 'created_at'];

    private const array WITH = ['branch', 'services:id,uuid,name,duration_minutes', 'workingHours'];

    public function __construct(Staff $model)
    {
        parent::__construct($model);
    }

    public function paginate(int $perPage = 15, array $columns = ['*']): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery()->with('branch'))
            ->paginate($perPage, $columns)
            ->withQueryString();
    }

    public function findByUuid(string $uuid): ?Staff
    {
        /** @var Staff|null */
        return $this->model->newQuery()->with(self::WITH)->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): Staff
    {
        $staff = $this->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Staff::class, [$uuid]);

        $staff->update($attributes);

        return $staff->fresh(self::WITH) ?? $staff;
    }

    public function deleteByUuid(string $uuid): bool
    {
        return (bool) $this->findByUuid($uuid)?->delete();
    }

    public function syncServices(int $staffId, array $serviceIds): void
    {
        $this->model->newQuery()->findOrFail($staffId)->services()->sync($serviceIds);
    }

    /** @return Collection<int, StaffWorkingHour> */
    public function replaceWorkingHours(int $staffId, array $rows): Collection
    {
        return DB::transaction(function () use ($staffId, $rows): Collection {
            StaffWorkingHour::query()->where('staff_id', $staffId)->delete();

            foreach ($rows as $row) {
                StaffWorkingHour::query()->create([...$row, 'staff_id' => $staffId]);
            }

            return StaffWorkingHour::query()->where('staff_id', $staffId)->orderBy('day_of_week')->get();
        });
    }
}
