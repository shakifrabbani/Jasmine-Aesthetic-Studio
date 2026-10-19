<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\CustomerStatus;
use App\Enums\MembershipTier;
use App\Support\Phone;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Customer extends Model
{
    use HasFactory, HasUuid, SoftDeletes;

    protected $fillable = [
        'name', 'phone', 'email', 'profile_image_path', 'date_of_birth', 'gender',
        'address', 'city', 'notes', 'membership_tier', 'reward_points', 'status',
    ];

    protected $hidden = ['id', 'phone_normalized'];

    /**
     * phone_normalized is the client's identity key (unique — see the
     * 2026_10_18 migration): kept in step with `phone` on every save, and
     * released when the record is deleted so the number can be used again.
     */
    protected static function booted(): void
    {
        static::saving(function (Customer $customer): void {
            if ($customer->isDirty('phone') || ! $customer->exists) {
                $customer->phone_normalized = $customer->trashed() ? null : Phone::normalize($customer->phone);
            }
        });

        static::softDeleted(function (Customer $customer): void {
            $customer->forceFill(['phone_normalized' => null])->saveQuietly();
        });

        static::restoring(function (Customer $customer): void {
            $key = Phone::normalize($customer->phone);
            $taken = $key !== null && static::query()->where('phone_normalized', $key)->whereKeyNot($customer->getKey())->exists();
            $customer->phone_normalized = $taken ? null : $key;
        });
    }

    protected function casts(): array
    {
        return [
            'date_of_birth' => 'date',
            'membership_tier' => MembershipTier::class,
            'reward_points' => 'integer',
            'status' => CustomerStatus::class,
        ];
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }
}
