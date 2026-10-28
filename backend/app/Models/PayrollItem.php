<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One line on a payslip. Amounts are positive; "type" says whether it adds or takes away. */
class PayrollItem extends Model
{
    public const array DEDUCTION_TYPES = ['advance_recovery', 'deduction'];

    protected $fillable = ['payroll_id', 'type', 'description', 'amount', 'meta'];

    protected $hidden = ['id', 'payroll_id'];

    protected function casts(): array
    {
        return ['amount' => 'decimal:2', 'meta' => 'array'];
    }

    public function payroll(): BelongsTo
    {
        return $this->belongsTo(Payroll::class);
    }
}
