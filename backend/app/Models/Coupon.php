<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\CouponStatus;
use App\Enums\DiscountType;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Coupon extends Model
{
    use HasFactory, HasUuid, SoftDeletes;

    protected $fillable = [
        'code', 'discount_type', 'discount_value', 'min_amount', 'max_discount', 'starts_at',
        'expires_at', 'usage_limit', 'usage_count', 'per_customer_limit', 'status',
    ];

    protected $hidden = ['id'];

    protected function casts(): array
    {
        return [
            'discount_type' => DiscountType::class,
            'discount_value' => 'decimal:2',
            'min_amount' => 'decimal:2',
            'max_discount' => 'decimal:2',
            'starts_at' => 'datetime',
            'expires_at' => 'datetime',
            'usage_limit' => 'integer',
            'usage_count' => 'integer',
            'per_customer_limit' => 'integer',
            'status' => CouponStatus::class,
        ];
    }

    public function services(): BelongsToMany
    {
        return $this->belongsToMany(Service::class, 'coupon_service');
    }

    public function redemptions(): HasMany
    {
        return $this->hasMany(CouponRedemption::class);
    }
}
