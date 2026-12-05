<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Stock sent back to the supplier from a purchase's batches. */
class PurchaseReturn extends Model
{
    use HasUuid, SoftDeletes;

    protected $table = 'clinic_purchase_returns';

    protected $guarded = ['id', 'uuid'];

    protected function casts(): array
    {
        return ['returned_on' => 'date:Y-m-d', 'total' => 'decimal:2'];
    }

    public function items(): HasMany
    {
        return $this->hasMany(PurchaseReturnItem::class);
    }
}
