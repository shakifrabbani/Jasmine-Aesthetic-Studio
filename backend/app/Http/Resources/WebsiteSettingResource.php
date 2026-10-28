<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\WebsiteSetting;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin WebsiteSetting */
class WebsiteSettingResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'salon_name' => $this->salon_name,
            'logo_path' => $this->logo_path,
            'logo_url' => $this->logoUrl(),
            'favicon_path' => $this->favicon_path,
            'favicon_url' => $this->faviconUrl(),
            'kiosk_media_path' => $this->kiosk_media_path,
            'kiosk_media_url' => $this->kioskMediaUrl(),
            'kiosk_media_type' => $this->kiosk_media_type,
            'currency' => $this->currency,
            'timezone' => $this->timezone,
            'language' => $this->language,
            'phone' => $this->phone,
            'email' => $this->email,
            'address' => $this->address,
            'business_hours' => $this->business_hours,
            'social_media' => $this->social_media,
            'google_maps_embed' => $this->google_maps_embed,
            'booking_settings' => $this->booking_settings,
            'maintenance_mode' => $this->maintenance_mode,
            'show_service_prices' => $this->show_service_prices,
            'updated_at' => $this->updated_at,
        ];
    }
}
