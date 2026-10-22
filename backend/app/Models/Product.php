<?php

declare(strict_types=1);

namespace App\Models;

use App\Traits\BelongsToBranch;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * Something sold over the counter, at one branch, at that branch's price and
 * from that branch's shelf. Sold at the till next to services and deals; a
 * bill line keeps the product's name and price as they were.
 */
class Product extends Model
{
    use BelongsToBranch, HasFactory, HasUuid, SoftDeletes;

    /** "Low stock" when the product has no threshold of its own. */
    public const int DEFAULT_LOW_STOCK = 5;

    protected $fillable = [
        'branch_id', 'name', 'sku', 'description', 'price', 'track_stock', 'stock_quantity',
        'low_stock_threshold', 'image_path', 'is_active',
    ];

    protected $hidden = ['id', 'branch_id'];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'track_stock' => 'boolean',
            'stock_quantity' => 'integer',
            'low_stock_threshold' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function movements(): HasMany
    {
        return $this->hasMany(ProductStockMovement::class);
    }

    public function lowStockAt(): int
    {
        return $this->low_stock_threshold ?? self::DEFAULT_LOW_STOCK;
    }

    /** Counted and running out (but not gone). */
    public function isLowOnStock(): bool
    {
        return $this->track_stock && $this->stock_quantity > 0 && $this->stock_quantity <= $this->lowStockAt();
    }

    /** Counted and none left. */
    public function isOutOfStock(): bool
    {
        return $this->track_stock && $this->stock_quantity <= 0;
    }
}
