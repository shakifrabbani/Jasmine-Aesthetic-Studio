<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Items a patient brought back from a bill: what was refunded, and what went back on the shelf. */
class SalesReturn extends Model
{
    use HasUuid, SoftDeletes;

    protected $table = 'clinic_sales_returns';

    protected $guarded = ['id', 'uuid'];

    protected function casts(): array
    {
        return ['total' => 'decimal:2', 'refunded' => 'decimal:2'];
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(Invoice::class)->withTrashed();
    }

    public function items(): HasMany
    {
        return $this->hasMany(SalesReturnItem::class);
    }

    public function toApi(): array
    {
        return [
            'uuid' => $this->uuid, 'number' => $this->number, 'invoice' => $this->invoice?->number, 'total' => $this->total, 'refunded' => $this->refunded,
            'method' => $this->method, 'reason' => $this->reason, 'created_at' => $this->created_at?->toIso8601String(),
            'items' => $this->items->map(fn (SalesReturnItem $i) => $i->only(['invoice_item_id', 'quantity', 'base_quantity', 'amount', 'condition', 'restocked']))->all(),
        ];
    }
}
