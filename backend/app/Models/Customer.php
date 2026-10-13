<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\CustomerStatus;
use App\Enums\MembershipTier;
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

    protected $hidden = ['id'];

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
