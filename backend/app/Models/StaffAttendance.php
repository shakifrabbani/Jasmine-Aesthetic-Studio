<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\AttendanceStatus;
use App\Models\Scopes\BranchScope;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StaffAttendance extends Model
{
    use HasUuid;

    protected $fillable = ['staff_id', 'date', 'status', 'check_in', 'check_out', 'notes'];

    protected $hidden = ['id', 'staff_id'];

    protected function casts(): array
    {
        return [
            'date' => 'date',
            'status' => AttendanceStatus::class,
        ];
    }

    /**
     * No branch_id of its own — it belongs to whichever branch its staff
     * member does, so it's scoped through that relation (see BranchScope).
     */
    protected static function booted(): void
    {
        static::addGlobalScope(new BranchScope('staff'));
    }

    public function staff(): BelongsTo
    {
        return $this->belongsTo(Staff::class);
    }
}
