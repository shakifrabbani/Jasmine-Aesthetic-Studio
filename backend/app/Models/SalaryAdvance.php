<?php

declare(strict_types=1);

namespace App\Models;

use App\Traits\BelongsToBranch;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Money lent to a staff member, taken back through payroll. */
class SalaryAdvance extends Model
{
    use BelongsToBranch, HasUuid;

    public const string ACTIVE = 'active';

    public const string SETTLED = 'settled';

    public const string CANCELLED = 'cancelled';

    protected $fillable = [
        'branch_id', 'staff_id', 'amount', 'recovered_amount', 'installment_amount', 'issued_on', 'payment_method',
        'reason', 'status', 'expense_id', 'created_by', 'cancelled_by', 'cancelled_at',
    ];

    protected $hidden = ['id', 'branch_id', 'staff_id', 'expense_id'];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'recovered_amount' => 'decimal:2',
            'installment_amount' => 'decimal:2',
            'issued_on' => 'date',
            'cancelled_at' => 'datetime',
        ];
    }

    public function staff(): BelongsTo
    {
        return $this->belongsTo(Staff::class)->withTrashed();
    }

    public function expense(): BelongsTo
    {
        return $this->belongsTo(Expense::class)->withTrashed();
    }

    public function recoveries(): HasMany
    {
        return $this->hasMany(PayrollAdvanceRecovery::class);
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function outstanding(): float
    {
        return round(max(0.0, (float) $this->amount - (float) $this->recovered_amount), 2);
    }
}
