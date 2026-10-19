<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\CashSessionStatus;
use App\Traits\BelongsToBranch;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One counter's shift, Day Open to Counter Close. Its figures are always
 * derived from the payments, refunds and movements recorded against it —
 * the closing snapshot is a copy kept for the record, never the source.
 */
class CashSession extends Model
{
    use BelongsToBranch, HasUuid;

    protected $fillable = [
        'client_uuid', 'branch_id', 'pos_counter_id', 'open_counter_key', 'business_date', 'status',
        'opened_by', 'opened_at', 'opening_cash', 'opening_note',
        'closed_by', 'closed_at', 'counted_cash', 'expected_cash', 'difference', 'closing_note',
        'closing_snapshot', 'awaited_transactions', 'finalized_at', 'reopen_count',
    ];

    protected $hidden = ['id', 'branch_id', 'pos_counter_id', 'open_counter_key', 'opened_by', 'closed_by', 'client_uuid'];

    protected function casts(): array
    {
        return [
            'business_date' => 'date',
            'status' => CashSessionStatus::class,
            'opened_at' => 'datetime',
            'closed_at' => 'datetime',
            'finalized_at' => 'datetime',
            'opening_cash' => 'decimal:2',
            'counted_cash' => 'decimal:2',
            'expected_cash' => 'decimal:2',
            'difference' => 'decimal:2',
            'closing_snapshot' => 'array',
            'awaited_transactions' => 'array',
            'reopen_count' => 'integer',
        ];
    }

    public function isOpen(): bool
    {
        return $this->status === CashSessionStatus::Open;
    }

    public function counter(): BelongsTo
    {
        return $this->belongsTo(PosCounter::class, 'pos_counter_id');
    }

    public function openedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'opened_by');
    }

    public function closedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'closed_by');
    }

    public function movements(): HasMany
    {
        return $this->hasMany(CashMovement::class);
    }

    public function events(): HasMany
    {
        return $this->hasMany(CashSessionEvent::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }
}
