<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\PaymentMethod;
use App\Enums\PaymentTransactionStatus;
use App\Traits\BelongsToBranch;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class Payment extends Model
{
    use BelongsToBranch, HasFactory, HasUuid, SoftDeletes;

    protected $fillable = [
        'branch_id', 'invoice_id', 'customer_id', 'amount', 'method', 'reference',
        'paid_at', 'status', 'notes', 'created_by',
    ];

    protected $hidden = ['id', 'branch_id', 'invoice_id', 'customer_id', 'created_by'];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'method' => PaymentMethod::class,
            'paid_at' => 'date',
            'status' => PaymentTransactionStatus::class,
        ];
    }

    public function invoice(): BelongsTo
    {
        // withTrashed: a payment still shows which bill it was taken against
        // after that bill is deleted.
        return $this->belongsTo(Invoice::class)->withTrashed();
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class)->withTrashed();
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
