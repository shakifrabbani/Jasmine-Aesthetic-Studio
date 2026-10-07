<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\StaffStatus;
use App\Traits\BelongsToBranch;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Staff extends Model
{
    use BelongsToBranch, HasFactory, HasUuid, SoftDeletes;

    /** Laravel would pluralise this to "staffs" otherwise. */
    protected $table = 'staff';

    protected $fillable = [
        'branch_id', 'name', 'email', 'phone', 'designation', 'photo_path', 'hired_at',
        'experience_years', 'salary', 'specialization',
        'working_hours_start', 'working_hours_end', 'status',
        'is_featured', 'display_order',
    ];

    protected $hidden = ['id', 'branch_id'];

    protected function casts(): array
    {
        return [
            'hired_at' => 'date',
            'experience_years' => 'integer',
            'salary' => 'decimal:2',
            'status' => StaffStatus::class,
            'is_featured' => 'boolean',
            'display_order' => 'integer',
        ];
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(StaffAttendance::class);
    }

    public function leaves(): HasMany
    {
        return $this->hasMany(StaffLeave::class);
    }

    public function workingHours(): HasMany
    {
        return $this->hasMany(StaffWorkingHour::class);
    }

    public function services(): BelongsToMany
    {
        return $this->belongsToMany(Service::class, 'staff_service');
    }
}
