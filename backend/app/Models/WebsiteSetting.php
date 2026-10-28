<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

/** Singleton — always exactly one row (id=1). Also backs the public "Contact" endpoint. */
class WebsiteSetting extends Model
{
    protected $fillable = [
        'salon_name', 'logo_path', 'favicon_path', 'kiosk_media_path', 'kiosk_media_type',
        'currency', 'timezone', 'language',
        'phone', 'email', 'address', 'business_hours', 'social_media',
        'google_maps_embed', 'booking_settings', 'maintenance_mode', 'show_service_prices',
    ];

    /** A site just created (no row yet) behaves like the column default: prices are shown. */
    protected $attributes = ['show_service_prices' => true];

    protected function casts(): array
    {
        return [
            'business_hours' => 'array',
            'social_media' => 'array',
            'booking_settings' => 'array',
            'maintenance_mode' => 'boolean',
            'show_service_prices' => 'boolean',
        ];
    }

    public function logoUrl(): ?string
    {
        return $this->logo_path ? Storage::disk('public')->url($this->logo_path) : null;
    }

    public function faviconUrl(): ?string
    {
        return $this->favicon_path ? Storage::disk('public')->url($this->favicon_path) : null;
    }

    public function kioskMediaUrl(): ?string
    {
        return $this->kiosk_media_path ? Storage::disk('public')->url($this->kiosk_media_path) : null;
    }
}
