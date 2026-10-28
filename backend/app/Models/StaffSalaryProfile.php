<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\CommissionBasis;
use App\Enums\SalaryType;
use App\Traits\BelongsToBranch;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/** One set of pay terms, in force from effective_from until the next profile replaces it. Never edited after the fact. */
class StaffSalaryProfile extends Model
{
    use BelongsToBranch, HasUuid;

    protected $fillable = [
        'branch_id', 'staff_id', 'effective_from', 'salary_type', 'base_salary',
        'commission_basis', 'commission_rate', 'incentive_type', 'incentive_value', 'incentive_target',
        'notes', 'created_by',
    ];

    protected $hidden = ['id', 'branch_id', 'staff_id'];

    protected function casts(): array
    {
        return [
            'effective_from' => 'date',
            'salary_type' => SalaryType::class,
            'commission_basis' => CommissionBasis::class,
            'base_salary' => 'decimal:2',
            'commission_rate' => 'decimal:2',
            'incentive_value' => 'decimal:2',
            'incentive_target' => 'decimal:2',
        ];
    }

    public function staff(): BelongsTo
    {
        return $this->belongsTo(Staff::class)->withTrashed();
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function services(): BelongsToMany
    {
        return $this->belongsToMany(Service::class, 'staff_salary_profile_service');
    }
}
