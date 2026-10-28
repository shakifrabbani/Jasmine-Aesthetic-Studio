<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** The slice of an advance a payroll took back. */
class PayrollAdvanceRecovery extends Model
{
    protected $fillable = ['payroll_id', 'salary_advance_id', 'amount'];

    protected $hidden = ['id', 'payroll_id', 'salary_advance_id'];

    protected function casts(): array
    {
        return ['amount' => 'decimal:2'];
    }

    public function payroll(): BelongsTo
    {
        return $this->belongsTo(Payroll::class);
    }

    public function advance(): BelongsTo
    {
        return $this->belongsTo(SalaryAdvance::class, 'salary_advance_id');
    }
}
