<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use Illuminate\Database\Eloquent\Model;

class SalesReturnItem extends Model
{
    protected $table = 'clinic_sales_return_items';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['quantity' => 'integer', 'base_quantity' => 'integer', 'amount' => 'decimal:2', 'restocked' => 'boolean'];
    }
}
