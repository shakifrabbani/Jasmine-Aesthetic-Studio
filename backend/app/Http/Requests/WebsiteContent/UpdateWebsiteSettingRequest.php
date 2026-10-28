<?php

declare(strict_types=1);

namespace App\Http\Requests\WebsiteContent;

use Illuminate\Foundation\Http\FormRequest;

class UpdateWebsiteSettingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * logo/favicon force this request to be multipart, where nested objects
     * can't travel as native JSON — the admin panel sends business_hours /
     * social_media / booking_settings as JSON-encoded strings in that case,
     * so decode them back into arrays before validation runs.
     */
    protected function prepareForValidation(): void
    {
        foreach (['business_hours', 'social_media', 'booking_settings'] as $field) {
            $value = $this->input($field);

            if (is_string($value)) {
                $decoded = json_decode($value, true);

                if (is_array($decoded)) {
                    $this->merge([$field => $decoded]);
                }
            }
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'salon_name' => ['nullable', 'string', 'max:255'],
            'logo' => ['nullable', 'image', 'max:5120'],
            'favicon' => ['nullable', 'image', 'max:2048'],
            // Kiosk idle-screen media — one file, image or video; type is
            // inferred server-side from the actual mime, not a separate field.
            'kiosk_media' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,mp4', 'max:51200'],
            // A distinct signal from "no file sent" (= leave the existing
            // one alone) — explicitly clears it back to the plain fallback
            // screen. Ignored if a new kiosk_media file is also sent.
            'clear_kiosk_media' => ['sometimes', 'boolean'],
            'currency' => ['nullable', 'string', 'max:10'],
            'timezone' => ['nullable', 'string', 'max:50'],
            'language' => ['nullable', 'string', 'max:10'],
            'phone' => ['nullable', 'string', 'max:50'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string', 'max:500'],
            'business_hours' => ['nullable', 'array'],
            'social_media' => ['nullable', 'array'],
            'google_maps_embed' => ['nullable', 'string'],
            'booking_settings' => ['nullable', 'array'],
            'maintenance_mode' => ['sometimes', 'boolean'],
            // Whether the website shows the prices of services and deals.
            'show_service_prices' => ['sometimes', 'boolean'],
        ];
    }
}
