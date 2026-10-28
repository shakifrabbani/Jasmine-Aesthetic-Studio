<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\PayrollPaymentMethod;
use App\Traits\BelongsToBranch;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One instalment actually paid out. Reversed (kept, marked) rather than deleted. */
class PayrollPayment extends Model
{
    use BelongsToBranch, HasUuid;

    public const string POSTED = 'posted';

    public const string REVERSED = 'reversed';

    protected $fillable = [
        'branch_id', 'payroll_id', 'staff_id', 'amount', 'method', 'paid_on', 'reference', 'notes', 'receipt_path',
        'status', 'expense_id', 'created_by', 'reversed_by', 'reversed_at', 'reverse_reason',
    ];

    protected $hidden = ['id', 'branch_id', 'payroll_id', 'staff_id', 'expense_id'];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'method' => PayrollPaymentMethod::class,
            'paid_on' => 'date',
            'reversed_at' => 'datetime',
        ];
    }

    public function payroll(): BelongsTo
    {
        return $this->belongsTo(Payroll::class);
    }

    public function staff(): BelongsTo
    {
        return $this->belongsTo(Staff::class)->withTrashed();
    }

    public function expense(): BelongsTo
    {
        return $this->belongsTo(Expense::class)->withTrashed();
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
