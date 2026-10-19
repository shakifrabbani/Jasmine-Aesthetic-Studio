<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One use of a coupon — at the till, always by a bill (invoice_id). Kept
 * for good: a bill voided later turns its redemption to `reversed` (the use
 * is given back) instead of deleting the record.
 */
class CouponRedemption extends Model
{
    public const string STATUS_REDEEMED = 'redeemed';

    public const string STATUS_REVERSED = 'reversed';

    protected $fillable = [
        'coupon_id', 'customer_id', 'invoice_id', 'branch_id', 'order_amount', 'discount_applied',
        'status', 'redeemed_at', 'reversed_at',
    ];

    protected $hidden = ['id'];

    protected function casts(): array
    {
        return [
            'order_amount' => 'decimal:2',
            'discount_applied' => 'decimal:2',
            'redeemed_at' => 'datetime',
            'reversed_at' => 'datetime',
        ];
    }

    public function coupon(): BelongsTo
    {
        return $this->belongsTo(Coupon::class)->withTrashed();
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class)->withTrashed();
    }

    public function invoice(): BelongsTo
    {
        // Another branch's bill must still show on the coupon's history.
        return $this->belongsTo(Invoice::class)->withoutGlobalScopes()->withTrashed();
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class)->withTrashed();
    }
}
