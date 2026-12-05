<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Money paid to a supplier, against one purchase or on account. */
class SupplierPayment extends Model
{
    use HasUuid, SoftDeletes;

    protected $table = 'clinic_supplier_payments';

    protected $guarded = ['id', 'uuid'];

    protected function casts(): array
    {
        return ['amount' => 'decimal:2', 'paid_on' => 'date:Y-m-d'];
    }
}
