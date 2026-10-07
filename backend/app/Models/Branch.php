<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\BranchStatus;
use App\Enums\UserRole;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * One physical salon location. Owns its staff, appointments, sales
 * (invoices/payments) and expenses — see BelongsToBranch. Shares the
 * website, service catalogue and customer base with every other branch.
 */
class Branch extends Model
{
    use HasFactory, HasUuid, SoftDeletes;

    protected $fillable = [
        'name', 'code', 'slug', 'phone', 'email', 'address', 'city', 'map_url',
        'business_hours', 'receipt_footer', 'status', 'display_order',
    ];

    protected $hidden = ['id'];

    protected function casts(): array
    {
        return [
            'business_hours' => 'array',
            'status' => BranchStatus::class,
            'display_order' => 'integer',
        ];
    }

    public function isActive(): bool
    {
        return $this->status === BranchStatus::Active && ! $this->trashed();
    }

    /**
     * The branch's own opening hours if it has them, otherwise the
     * salon-wide default from Website Settings — so a new branch with no
     * custom hours behaves exactly like the original single salon did.
     *
     * @return array<string, array{open?: string, close?: string, closed?: bool}>
     */
    public function effectiveBusinessHours(): array
    {
        if (! empty($this->business_hours)) {
            return $this->business_hours;
        }

        return WebsiteSetting::query()->first()?->business_hours ?? [];
    }

    /** @param  Builder<Branch>  $query */
    public function scopeActive(Builder $query): void
    {
        $query->where('status', BranchStatus::Active->value);
    }

    /** @param  Builder<Branch>  $query */
    public function scopeOrdered(Builder $query): void
    {
        $query->orderBy('display_order')->orderBy('name');
    }

    public function admins(): HasMany
    {
        return $this->hasMany(User::class)->where('role', UserRole::BranchAdmin->value);
    }

    public function staff(): HasMany
    {
        return $this->hasMany(Staff::class);
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    public function expenses(): HasMany
    {
        return $this->hasMany(Expense::class);
    }
}
