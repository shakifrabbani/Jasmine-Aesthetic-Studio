<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/** A supplier's invoice, received into stock as batches (ClinicPharmacy::receive). */
class Purchase extends Model
{
    use HasUuid, SoftDeletes;

    protected $table = 'clinic_purchases';

    protected $guarded = ['id', 'uuid'];

    protected function casts(): array
    {
        return ['purchased_on' => 'date:Y-m-d', 'subtotal' => 'decimal:2', 'discount' => 'decimal:2', 'tax' => 'decimal:2', 'total' => 'decimal:2', 'returned_amount' => 'decimal:2', 'paid_amount' => 'decimal:2'];
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class)->withTrashed();
    }

    public function items(): HasMany
    {
        return $this->hasMany(PurchaseItem::class)->orderBy('id');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(SupplierPayment::class)->orderBy('id');
    }

    public function returns(): HasMany
    {
        return $this->hasMany(PurchaseReturn::class)->orderBy('id');
    }

    /** What is still owed on this invoice. */
    public function due(): float
    {
        return round(max(0, (float) $this->total - (float) $this->returned_amount - (float) $this->paid_amount), 2);
    }

    public function toApi(bool $full = false): array
    {
        $data = [
            'uuid' => $this->uuid, 'number' => $this->number, 'supplier_invoice_no' => $this->supplier_invoice_no, 'purchased_on' => $this->purchased_on?->toDateString(),
            'supplier' => $this->supplier ? ['uuid' => $this->supplier->uuid, 'name' => $this->supplier->name] : null,
            'subtotal' => $this->subtotal, 'discount' => $this->discount, 'tax' => $this->tax, 'total' => $this->total, 'returned_amount' => $this->returned_amount,
            'paid_amount' => $this->paid_amount, 'due' => $this->due(), 'notes' => $this->notes, 'created_at' => $this->created_at?->toIso8601String(),
            'items_count' => $this->relationLoaded('items') ? $this->items->count() : null,
        ];
        if ($full) {
            $data['items'] = $this->items->map(fn (PurchaseItem $i) => $i->toApi())->all();
            $data['payments'] = $this->payments->map(fn (SupplierPayment $p) => ['uuid' => $p->uuid, 'amount' => $p->amount, 'method' => $p->method, 'reference' => $p->reference, 'paid_on' => $p->paid_on?->toDateString()])->all();
            $data['returns'] = $this->returns->map(fn (PurchaseReturn $r) => ['uuid' => $r->uuid, 'number' => $r->number, 'returned_on' => $r->returned_on?->toDateString(), 'total' => $r->total, 'reason' => $r->reason])->all();
        }

        return $data;
    }
}
