<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use Illuminate\Database\Eloquent\Model;

/** How much of a sold line came from which batch. */
class InvoiceItemBatch extends Model
{
    protected $table = 'clinic_invoice_item_batches';

    protected $guarded = ['id'];

    public $timestamps = false;

    protected function casts(): array
    {
        return ['base_quantity' => 'integer', 'returned_base_quantity' => 'integer', 'cost_per_base' => 'decimal:4'];
    }
}
