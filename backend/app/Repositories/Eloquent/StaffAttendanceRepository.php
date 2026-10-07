<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\StaffAttendance;
use App\Repositories\Interfaces\StaffAttendanceRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;

class StaffAttendanceRepository extends BaseRepository implements StaffAttendanceRepositoryInterface
{
    public function __construct(StaffAttendance $model)
    {
        parent::__construct($model);
    }

    public function forStaff(int $staffId, int $limit = 31): Collection
    {
        return $this->model->newQuery()
            ->where('staff_id', $staffId)
            ->latest('date')
            ->limit($limit)
            ->get();
    }

    public function markAttendance(array $attributes): StaffAttendance
    {
        /** @var StaffAttendance */
        return $this->model->newQuery()->updateOrCreate(
            ['staff_id' => $attributes['staff_id'], 'date' => $attributes['date']],
            $attributes,
        );
    }
}
