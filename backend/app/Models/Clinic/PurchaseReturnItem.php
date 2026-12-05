<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use Illuminate\Database\Eloquent\Model;

class PurchaseReturnItem extends Model
{
    protected $table = 'clinic_purchase_return_items';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['base_quantity' => 'integer', 'amount' => 'decimal:2'];
    }
}
