<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\BillingPeriod;
use App\Enums\PricingPlanStatus;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class PricingPlan extends Model
{
    use HasFactory, HasUuid, SoftDeletes;

    protected $fillable = [
        'name', 'slug', 'short_description', 'description', 'price', 'billing_period', 'currency',
        'features', 'is_popular', 'badge_text', 'cta_text', 'cta_url', 'display_order', 'status',
        'is_featured', 'seo_title', 'seo_description',
    ];

    protected $hidden = ['id'];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'features' => 'array',
            'is_popular' => 'boolean',
            'is_featured' => 'boolean',
            'display_order' => 'integer',
            'billing_period' => BillingPeriod::class,
            'status' => PricingPlanStatus::class,
        ];
    }
}
