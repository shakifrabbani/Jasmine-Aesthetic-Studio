<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\BookingStatus;
use App\Enums\PaymentStatus;
use App\Traits\BelongsToBranch;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class Booking extends Model
{
    use BelongsToBranch, HasFactory, HasUuid, SoftDeletes;

    protected $fillable = [
        'branch_id', 'customer_id', 'staff_id', 'service_id', 'scheduled_at', 'ends_at', 'status', 'price', 'notes',
        'payment_status', 'payment_method', 'paid_at', 'invoice_number', 'reminder_sent_at',
    ];

    protected $hidden = ['id', 'branch_id', 'customer_id', 'staff_id', 'service_id'];

    protected function casts(): array
    {
        return [
            'scheduled_at' => 'datetime',
            'ends_at' => 'datetime',
            'status' => BookingStatus::class,
            'price' => 'decimal:2',
            'payment_status' => PaymentStatus::class,
            'paid_at' => 'datetime',
            'reminder_sent_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        // Human-quotable identifier for phone/desk use — the uuid is for URLs,
        // this is what staff read out to a customer.
        static::creating(function (Booking $booking): void {
            $booking->reference ??= 'TNB-'.Str::upper(Str::random(8));
        });
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function staff(): BelongsTo
    {
        return $this->belongsTo(Staff::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    public function invoice(): HasOne
    {
        return $this->hasOne(Invoice::class);
    }

    /**
     * The bill this appointment was charged on (bookings.invoice_id). A till
     * sale with three services is three bookings on one bill, so this — not
     * invoice() above, which only finds a bill's first booking — is how an
     * appointment reaches its bill.
     */
    public function bill(): BelongsTo
    {
        return $this->belongsTo(Invoice::class, 'invoice_id');
    }
}
