<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\StockMovementType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One change to a product's stock — the ledger behind products.stock_quantity. Never edited. */
class ProductStockMovement extends Model
{
    public const ?string UPDATED_AT = null;

    protected $fillable = ['product_id', 'branch_id', 'type', 'quantity_change', 'balance_after', 'invoice_id', 'user_id', 'note'];

    protected $hidden = ['id', 'product_id', 'branch_id', 'invoice_id', 'user_id'];

    protected function casts(): array
    {
        return [
            'type' => StockMovementType::class,
            'quantity_change' => 'integer',
            'balance_after' => 'integer',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(Invoice::class)->withTrashed();
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
