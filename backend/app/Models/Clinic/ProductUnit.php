<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

/** A pack a medicine comes in (strip, box, bottle…): how many base units it holds, and its own price. */
class ProductUnit extends Model
{
    use HasUuid, SoftDeletes;

    protected $table = 'clinic_product_units';

    protected $guarded = ['id', 'uuid'];

    protected function casts(): array
    {
        return ['base_quantity' => 'integer', 'price' => 'decimal:2', 'cost_price' => 'decimal:2', 'is_purchase_unit' => 'boolean', 'sort_order' => 'integer'];
    }

    public function toApi(bool $withCost): array
    {
        return ['uuid' => $this->uuid, 'name' => $this->name, 'base_quantity' => $this->base_quantity, 'price' => $this->price, 'is_purchase_unit' => $this->is_purchase_unit]
            + ($withCost ? ['cost_price' => $this->cost_price] : []);
    }
}
