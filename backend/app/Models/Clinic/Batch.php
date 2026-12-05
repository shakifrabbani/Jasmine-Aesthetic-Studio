<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One batch of a medicine: its own stock (base units), expiry and cost. Sold first expiry, first out. */
class Batch extends Model
{
    use HasUuid;

    protected $table = 'clinic_batches';

    protected $guarded = ['id', 'uuid'];

    protected function casts(): array
    {
        return ['manufactured_on' => 'date:Y-m-d', 'expires_on' => 'date:Y-m-d', 'received_quantity' => 'integer', 'quantity' => 'integer', 'cost_per_base' => 'decimal:4'];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class)->withTrashed();
    }

    public function isExpired(): bool
    {
        return $this->expires_on !== null && $this->expires_on->lt(today());
    }

    /** @param Builder<static> $query  Not expired (no expiry counts as good). */
    public function scopeValid(Builder $query): void
    {
        $query->where(fn (Builder $q) => $q->whereNull('expires_on')->orWhereDate('expires_on', '>=', today()));
    }

    /** @param Builder<static> $query  First expiry first; a batch with no expiry last; then oldest. */
    public function scopeFefo(Builder $query): void
    {
        $query->orderByRaw('case when expires_on is null then 1 else 0 end')->orderBy('expires_on')->orderBy('id');
    }

    public function toApi(bool $withCost): array
    {
        return [
            'uuid' => $this->uuid, 'batch_number' => $this->batch_number, 'manufactured_on' => $this->manufactured_on?->toDateString(),
            'expires_on' => $this->expires_on?->toDateString(), 'received_quantity' => $this->received_quantity, 'quantity' => $this->quantity,
            'is_expired' => $this->isExpired(), 'supplier' => $this->supplier?->name,
        ] + ($withCost ? ['cost_per_base' => $this->cost_per_base] : []);
    }
}
