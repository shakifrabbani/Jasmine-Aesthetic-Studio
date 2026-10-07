<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\DiscountType;
use App\Enums\OfferAvailability;
use App\Enums\OfferStatus;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

class Offer extends Model
{
    use HasFactory, HasUuid, SoftDeletes;

    protected $fillable = [
        'name', 'slug', 'description', 'discount_type', 'discount_value', 'starts_at', 'ends_at',
        'banner_image_path', 'thumbnail_path', 'coupon_code', 'usage_limit', 'usage_count',
        'min_order_value', 'status', 'is_featured', 'display_order', 'cta_text', 'cta_url',
    ];

    protected $hidden = ['id'];

    protected function casts(): array
    {
        return [
            'discount_type' => DiscountType::class,
            'discount_value' => 'decimal:2',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'usage_limit' => 'integer',
            'usage_count' => 'integer',
            'min_order_value' => 'decimal:2',
            'status' => OfferStatus::class,
            'is_featured' => 'boolean',
            'display_order' => 'integer',
        ];
    }

    public function services(): BelongsToMany
    {
        return $this->belongsToMany(Service::class, 'offer_service');
    }

    public function availability(): OfferAvailability
    {
        if ($this->status === OfferStatus::Inactive) {
            return OfferAvailability::Inactive;
        }

        $now = Carbon::now();

        return match (true) {
            $now->lt($this->starts_at) => OfferAvailability::Upcoming,
            $now->gt($this->ends_at) => OfferAvailability::Expired,
            default => OfferAvailability::Active,
        };
    }
}
