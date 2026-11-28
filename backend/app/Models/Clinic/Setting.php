<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use Illuminate\Support\Facades\Cache;

class Setting extends \Illuminate\Database\Eloquent\Model
{
    protected $table = 'clinic_settings';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['business_hours' => 'array', 'social_links' => 'array', 'online_booking' => 'boolean', 'show_prices' => 'boolean'];
    }

    private const string CACHE_KEY = 'clinic.settings';

    /**
     * The clinic's one settings row (created on first use). Read on nearly
     * every clinic request, so kept in the cache and dropped whenever it is
     * saved; a copy is handed out, so a caller can never change the cached one.
     */
    public static function current(): self
    {
        $settings = Cache::rememberForever(self::CACHE_KEY, fn () => self::query()->first()
            ?? self::query()->create(['name' => 'Jasmine Skin Clinic', 'tagline' => 'Where Science Meets Radiance', 'phone' => '0311 2222505'])->refresh());

        return clone $settings;
    }

    protected static function booted(): void
    {
        static::saved(fn () => Cache::forget(self::CACHE_KEY));
        static::deleted(fn () => Cache::forget(self::CACHE_KEY));
    }
}
