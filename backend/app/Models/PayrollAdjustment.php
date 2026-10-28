<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\AdjustmentKind;
use App\Traits\BelongsToBranch;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/** A one-off bonus/allowance or penalty/absence cut for a month. Free to change until a payroll takes it. */
class PayrollAdjustment extends Model
{
    use BelongsToBranch, HasUuid, SoftDeletes;

    protected $fillable = ['branch_id', 'staff_id', 'period', 'kind', 'category', 'amount', 'reason', 'payroll_id', 'created_by'];

    protected $hidden = ['id', 'branch_id', 'staff_id', 'payroll_id'];

    protected function casts(): array
    {
        return ['kind' => AdjustmentKind::class, 'amount' => 'decimal:2'];
    }

    public function staff(): BelongsTo
    {
        return $this->belongsTo(Staff::class)->withTrashed();
    }

    public function payroll(): BelongsTo
    {
        return $this->belongsTo(Payroll::class);
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
