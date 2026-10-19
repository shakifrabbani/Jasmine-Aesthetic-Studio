<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\CashMovementType;
use App\Traits\BelongsToBranch;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Cash put into or taken out of a drawer (not a sale, payment or refund). */
class CashMovement extends Model
{
    use BelongsToBranch, HasUuid;

    protected $fillable = ['client_uuid', 'cash_session_id', 'branch_id', 'type', 'amount', 'reason', 'expense_id', 'created_by', 'occurred_at'];

    protected $hidden = ['id', 'cash_session_id', 'branch_id', 'expense_id', 'created_by'];

    protected function casts(): array
    {
        return ['type' => CashMovementType::class, 'amount' => 'decimal:2', 'occurred_at' => 'datetime'];
    }

    public function session(): BelongsTo
    {
        return $this->belongsTo(CashSession::class, 'cash_session_id');
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
