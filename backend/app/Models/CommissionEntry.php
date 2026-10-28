<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * An invoice line paid out as commission in one payroll (or clawed back, when
 * the sale was later refunded/voided). unique(invoice_item_id, kind) is the
 * guarantee a sale is never counted twice.
 */
class CommissionEntry extends Model
{
    public const string COMMISSION = 'commission';

    public const string CLAWBACK = 'clawback';

    protected $fillable = ['payroll_id', 'staff_id', 'invoice_item_id', 'kind', 'base_amount', 'rate', 'amount'];

    protected $hidden = ['id', 'payroll_id', 'staff_id', 'invoice_item_id'];

    protected function casts(): array
    {
        return ['base_amount' => 'decimal:2', 'rate' => 'decimal:2', 'amount' => 'decimal:2'];
    }

    public function payroll(): BelongsTo
    {
        return $this->belongsTo(Payroll::class);
    }

    public function invoiceItem(): BelongsTo
    {
        return $this->belongsTo(InvoiceItem::class);
    }
}
