<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One line of a purchase: the pack bought, how many, and the batch it became. Keeps the pack's size then. */
class PurchaseItem extends Model
{
    protected $table = 'clinic_purchase_items';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'unit_base_quantity' => 'integer', 'packages' => 'integer', 'base_quantity' => 'integer', 'returned_base_quantity' => 'integer',
            'price_per_package' => 'decimal:2', 'discount' => 'decimal:2', 'tax' => 'decimal:2', 'amount' => 'decimal:2', 'cost_per_base' => 'decimal:4',
            'manufactured_on' => 'date:Y-m-d', 'expires_on' => 'date:Y-m-d',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class);
    }

    public function toApi(): array
    {
        return [
            'id' => $this->id, 'product' => ['uuid' => $this->product?->uuid, 'name' => $this->product?->name, 'base_unit' => $this->product?->base_unit],
            'unit_name' => $this->unit_name, 'unit_base_quantity' => $this->unit_base_quantity, 'packages' => $this->packages, 'base_quantity' => $this->base_quantity,
            'price_per_package' => $this->price_per_package, 'discount' => $this->discount, 'tax' => $this->tax, 'amount' => $this->amount, 'cost_per_base' => $this->cost_per_base,
            'batch_number' => $this->batch_number, 'manufactured_on' => $this->manufactured_on?->toDateString(), 'expires_on' => $this->expires_on?->toDateString(),
            'returned_base_quantity' => $this->returned_base_quantity, 'batch' => $this->batch ? ['uuid' => $this->batch->uuid, 'quantity' => $this->batch->quantity] : null,
        ];
    }
}
