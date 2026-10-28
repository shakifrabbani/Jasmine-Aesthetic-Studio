<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\PayrollPaymentStatus;
use App\Enums\PayrollStatus;
use App\Enums\SalaryType;
use App\Traits\BelongsToBranch;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** One staff member's payslip for one month. Voided, never deleted. */
class Payroll extends Model
{
    use BelongsToBranch, HasUuid;

    protected $fillable = [
        'branch_id', 'staff_id', 'period', 'period_start', 'period_end', 'status', 'payment_status', 'salary_type',
        'base_amount', 'commission_amount', 'incentive_amount', 'other_earnings', 'gross_amount',
        'advance_recovery', 'other_deductions', 'total_deductions', 'net_payable', 'paid_amount',
        'active_key', 'rule_snapshot', 'notes', 'generated_by', 'approved_by', 'approved_at',
        'voided_by', 'voided_at', 'void_reason',
    ];

    protected $hidden = ['id', 'branch_id', 'staff_id', 'active_key'];

    protected function casts(): array
    {
        return [
            'period_start' => 'date',
            'period_end' => 'date',
            'status' => PayrollStatus::class,
            'payment_status' => PayrollPaymentStatus::class,
            'salary_type' => SalaryType::class,
            'base_amount' => 'decimal:2',
            'commission_amount' => 'decimal:2',
            'incentive_amount' => 'decimal:2',
            'other_earnings' => 'decimal:2',
            'gross_amount' => 'decimal:2',
            'advance_recovery' => 'decimal:2',
            'other_deductions' => 'decimal:2',
            'total_deductions' => 'decimal:2',
            'net_payable' => 'decimal:2',
            'paid_amount' => 'decimal:2',
            'rule_snapshot' => 'array',
            'approved_at' => 'datetime',
            'voided_at' => 'datetime',
        ];
    }

    public function staff(): BelongsTo
    {
        return $this->belongsTo(Staff::class)->withTrashed();
    }

    public function items(): HasMany
    {
        return $this->hasMany(PayrollItem::class)->orderBy('id');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(PayrollPayment::class)->latest('paid_on')->latest('id');
    }

    public function commissionEntries(): HasMany
    {
        return $this->hasMany(CommissionEntry::class);
    }

    public function advanceRecoveries(): HasMany
    {
        return $this->hasMany(PayrollAdvanceRecovery::class);
    }

    public function generatedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'generated_by');
    }

    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function remaining(): float
    {
        return round(max(0.0, (float) $this->net_payable - (float) $this->paid_amount), 2);
    }

    public static function activeKey(int $staffId, string $period): string
    {
        return $staffId.':'.$period;
    }
}
