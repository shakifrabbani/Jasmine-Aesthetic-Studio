<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * How one branch treats a salon-menu service: its own price (and optional
 * sale price), or hidden at that branch. Absent = the salon defaults.
 *
 * @property bool $is_hidden
 * @property string|null $price
 * @property string|null $discount_price
 */
class BranchServiceSetting extends Model
{
    protected $fillable = ['branch_id', 'service_id', 'is_hidden', 'price', 'discount_price'];

    protected function casts(): array
    {
        return [
            'is_hidden' => 'boolean',
            'price' => 'decimal:2',
            'discount_price' => 'decimal:2',
        ];
    }

    /** Whether the branch sets its own price (vs only hiding the item). */
    public function overridesPrice(): bool
    {
        return $this->price !== null || $this->discount_price !== null;
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }
}
