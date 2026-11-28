<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\CategoryStatus;
use App\Enums\ServiceGender;
use App\Enums\ServiceStatus;
use App\Support\Pricing;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

class Service extends Model
{
    use HasFactory, HasUuid, SoftDeletes;

    /**
     * Duration is optional (admin can leave it blank — not every deal or
     * package has a fixed length) but the booking/availability engine
     * still needs a concrete number of minutes to reserve a slot; this is
     * that fallback, applied only at scheduling time, never persisted.
     */
    public const int DEFAULT_DURATION_MINUTES = 60;

    /** Deals and packages are Service rows under this name; it is not a menu category (no Category row, no category_id). */
    public const string DEALS_CATEGORY = 'Deals & Packages';

    protected $fillable = [
        'branch_id', 'name', 'slug', 'category', 'gender', 'description', 'price', 'discount_price',
        'price_type', 'max_price', 'price_options', 'price_note', 'price_to_confirm',
        'duration_minutes', 'image_path', 'is_featured', 'display_order', 'meta_title', 'meta_description', 'status',
    ];

    protected $hidden = ['id'];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'discount_price' => 'decimal:2',
            'max_price' => 'decimal:2',
            'price_options' => 'array',
            'price_to_confirm' => 'boolean',
            'display_order' => 'integer',
            'duration_minutes' => 'integer',
            'is_featured' => 'boolean',
            'status' => ServiceStatus::class,
            'gender' => ServiceGender::class,
        ];
    }

    /**
     * `category` is always the linked Category's name, whoever saves the
     * service — the admin API (which only accepts existing categories), a
     * seeder or an import. A name no category has yet gets one, published,
     * so nothing can sit on a menu outside the Categories list again.
     */
    protected static function booted(): void
    {
        // Pricing fields always agree with the price type (App\Support\Pricing).
        static::saving(function (Service $service): void {
            $priced = Pricing::normalize($service->only(['price_type', 'price', 'max_price', 'price_options']));
            foreach ($priced as $key => $value) {
                $service->setAttribute($key, $value);
            }
            if ($service->price_type !== 'fixed') {
                // A sale price is a fixed price's discount; it means nothing for a range or options.
                $service->discount_price = null;
            }
        });

        static::saving(function (Service $service): void {
            if (! $service->isDirty('category') && ($service->category_id !== null || $service->isDeal())) {
                return;
            }

            $name = trim((string) $service->category);
            if ($name === '' || $service->isDeal()) {
                $service->category_id = null;

                return;
            }

            $category = Category::findByName($name) ?? Category::query()->create([
                'name' => $name,
                'slug' => Category::uniqueSlug($name),
                'status' => CategoryStatus::Published,
                'display_order' => Category::nextDisplayOrder(),
            ]);

            $service->category_id = $category->id;
            $service->category = $category->name;
        });
    }

    /** Named apart from the `category` column (the name), which an Eloquent relation of the same name would shadow when serialised. */
    public function menuCategory(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'category_id');
    }

    public function isDeal(): bool
    {
        return $this->category === self::DEALS_CATEGORY;
    }

    /**
     * Whether the till may charge a price of its own for this item: only
     * items in the category the Super Admin opened for it (Categories →
     * "Price set at the till"). A deal never — it has no category.
     */
    public function isPosPriceEditable(): bool
    {
        return ! $this->isDeal() && (bool) $this->menuCategory?->pos_price_editable;
    }

    /** What a menu shows: services whose category is published, plus deals (which have none). */
    public function scopeInPublishedCategory(Builder $query): Builder
    {
        return $query->where(fn (Builder $inner) => $inner
            ->where('services.category', self::DEALS_CATEGORY)
            ->orWhereHas('menuCategory', fn (Builder $category) => $category->where('status', CategoryStatus::Published)));
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    /** Minutes to actually reserve for this service — see DEFAULT_DURATION_MINUTES. */
    public function durationForScheduling(): int
    {
        return $this->duration_minutes ?? self::DEFAULT_DURATION_MINUTES;
    }

    public function staff(): BelongsToMany
    {
        return $this->belongsToMany(Staff::class, 'staff_service');
    }

    /** Set for a service/deal only one branch offers; null for the salon menu. */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function isBranchOnly(): bool
    {
        return $this->branch_id !== null;
    }

    public function branchSettings(): HasMany
    {
        return $this->hasMany(BranchServiceSetting::class);
    }

    /**
     * One branch's setting — only meaningful when eager-loaded constrained to
     * that branch (BranchMenuService::scopeToBranch() does).
     */
    public function branchSetting(): HasOne
    {
        return $this->hasOne(BranchServiceSetting::class);
    }

    /** The branch setting eager-loaded for the current branch, if any. */
    public function loadedBranchSetting(): ?BranchServiceSetting
    {
        return $this->relationLoaded('branchSetting') ? $this->getRelation('branchSetting') : null;
    }

    /*
    | Prices at a branch. A branch that sets its own price replaces both the
    | regular and the sale price; one that only hides an item keeps the salon
    | prices. With no setting these are simply the salon prices.
    */

    public function listPrice(?BranchServiceSetting $setting = null): float
    {
        return (float) ($setting?->overridesPrice() && $setting->price !== null ? $setting->price : $this->price);
    }

    public function salePrice(?BranchServiceSetting $setting = null): ?float
    {
        $sale = $setting?->overridesPrice() ? $setting->discount_price : $this->discount_price;

        return $sale !== null ? (float) $sale : null;
    }

    /** What a client actually pays. */
    public function effectivePrice(?BranchServiceSetting $setting = null): float
    {
        return $this->salePrice($setting) ?? $this->listPrice($setting);
    }
}
