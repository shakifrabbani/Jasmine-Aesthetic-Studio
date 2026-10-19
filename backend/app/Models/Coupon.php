<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\CouponStatus;
use App\Enums\DiscountType;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\DB;

class Coupon extends Model
{
    use HasFactory, HasUuid, SoftDeletes;

    protected $fillable = [
        'branch_id', 'code', 'name', 'discount_type', 'discount_value', 'min_amount', 'max_discount', 'starts_at',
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

    /** The branch whose admin made it (usable only there); null = the salon's (the Super Admin's). */
    public function ownerBranch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    /** Coupons a branch can use (and its admin can see): the salon's that reach it, and its own. */
    public function scopeVisibleAtBranch(Builder $query, int $branchId): Builder
    {
        return $query->where(fn (Builder $q) => $q
            ->where('branch_id', $branchId)
            ->orWhere(fn (Builder $salon) => $salon->whereNull('branch_id')->where(fn (Builder $reach) => $reach
                ->whereDoesntHave('branches')
                ->orWhereHas('branches', fn (Builder $b) => $b->whereKey($branchId)))));
    }

    /** Empty = usable at every branch. */
    public function branches(): BelongsToMany
    {
        return $this->belongsToMany(Branch::class, 'coupon_branch');
    }

    /**
     * usage_count is a running total of the uses that stand (status
     * redeemed). Anything that deletes redemption rows in bulk (the data
     * clean-up commands) calls this so the totals match the rows again —
     * otherwise a one-time coupon used in a deleted test sale stays "used".
     */
    public static function resyncUsageCounts(): void
    {
        $redeemed = CouponRedemption::STATUS_REDEEMED;

        DB::table('coupons')->update([
            'usage_count' => DB::raw("(select count(*) from coupon_redemptions where coupon_redemptions.coupon_id = coupons.id and coupon_redemptions.status = '{$redeemed}')"),
        ]);
    }

    /**
     * Branches being removed for good. A coupon limited to branches that are
     * all among them is switched off — with its branch list emptied it would
     * otherwise read as "every branch" and start working everywhere — then
     * their branch links go.
     *
     * @param  array<int, int>  $branchIds
     */
    public static function forgetBranches(array $branchIds): void
    {
        if ($branchIds === []) {
            return;
        }

        $affected = DB::table('coupon_branch')->whereIn('branch_id', $branchIds)->distinct()->pluck('coupon_id');
        $stillElsewhere = DB::table('coupon_branch')->whereIn('coupon_id', $affected)->whereNotIn('branch_id', $branchIds)->distinct()->pluck('coupon_id');

        DB::table('coupons')->whereIn('id', $affected->diff($stillElsewhere)->all())->update(['status' => CouponStatus::Inactive->value]);
        // A branch's own coupons go with it (their uses stay on record).
        DB::table('coupons')->whereIn('branch_id', $branchIds)->whereNull('deleted_at')
            ->update(['status' => CouponStatus::Inactive->value, 'deleted_at' => now()]);
        DB::table('coupon_branch')->whereIn('branch_id', $branchIds)->delete();
    }

    public function redemptions(): HasMany
    {
        return $this->hasMany(CouponRedemption::class);
    }
}
