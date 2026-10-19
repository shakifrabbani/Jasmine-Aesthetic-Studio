<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\InvoicePaymentStatus;
use App\Enums\InvoiceSource;
use App\Traits\BelongsToBranch;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

class Invoice extends Model
{
    use BelongsToBranch, HasFactory, HasUuid, SoftDeletes;

    protected $fillable = [
        'branch_id', 'cash_session_id', 'offline_recorded_at', 'review_reason', 'invoice_number', 'customer_id', 'booking_id', 'staff_id', 'staff_name', 'coupon_id', 'coupon_code', 'source', 'idempotency_key', 'issue_date', 'due_date',
        'subtotal', 'discount_amount', 'tax_amount', 'total', 'paid_amount',
        'payment_status', 'payment_method', 'notes', 'sent_at', 'created_by',
        'voided_at', 'voided_by', 'void_reason',
    ];

    protected $hidden = ['id', 'branch_id', 'cash_session_id', 'customer_id', 'booking_id', 'staff_id', 'coupon_id', 'created_by', 'idempotency_key'];

    protected function casts(): array
    {
        return [
            'issue_date' => 'date',
            'due_date' => 'date',
            'subtotal' => 'decimal:2',
            'discount_amount' => 'decimal:2',
            'tax_amount' => 'decimal:2',
            'total' => 'decimal:2',
            'paid_amount' => 'decimal:2',
            'payment_status' => InvoicePaymentStatus::class,
            'source' => InvoiceSource::class,
            'sent_at' => 'datetime',
            'voided_at' => 'datetime',
            'offline_recorded_at' => 'datetime',
        ];
    }

    /** Never stored — a due date that's passed with money still owed. */
    public function isOverdue(): bool
    {
        return $this->due_date !== null
            && $this->due_date->lt(Carbon::today())
            && ! in_array($this->payment_status, [InvoicePaymentStatus::Paid, InvoicePaymentStatus::Cancelled], true);
    }

    public function isVoided(): bool
    {
        return $this->payment_status === InvoicePaymentStatus::Cancelled;
    }

    public function remainingAmount(): float
    {
        // A voided bill is closed — nothing is owed on it any more.
        if ($this->isVoided()) {
            return 0.0;
        }

        return round((float) $this->total - (float) $this->paid_amount, 2);
    }

    public function customer(): BelongsTo
    {
        // withTrashed: a bill keeps naming who it was for (and stays findable
        // by that name) after the customer's record is deleted.
        return $this->belongsTo(Customer::class)->withTrashed();
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    /** Who served the client. staff_name is the snapshot a bill prints; this is the live record. */
    public function staff(): BelongsTo
    {
        return $this->belongsTo(Staff::class)->withTrashed();
    }

    public function coupon(): BelongsTo
    {
        return $this->belongsTo(Coupon::class)->withTrashed();
    }

    public function couponRedemption(): HasOne
    {
        return $this->hasOne(CouponRedemption::class);
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function voidedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'voided_by');
    }

    public function items(): HasMany
    {
        return $this->hasMany(InvoiceItem::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }
}
