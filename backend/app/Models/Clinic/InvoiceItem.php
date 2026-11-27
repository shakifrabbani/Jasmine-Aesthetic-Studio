<?php

declare(strict_types=1);

namespace App\Models\Clinic;

class InvoiceItem extends \Illuminate\Database\Eloquent\Model
{
    protected $table = 'clinic_invoice_items';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['quantity' => 'integer', 'unit_price' => 'decimal:2', 'amount' => 'decimal:2'];
    }
}
