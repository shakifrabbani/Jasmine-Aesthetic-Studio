<?php

declare(strict_types=1);

namespace App\Models\Clinic;

class Setting extends \Illuminate\Database\Eloquent\Model
{
    protected $table = 'clinic_settings';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['business_hours' => 'array', 'online_booking' => 'boolean', 'show_prices' => 'boolean'];
    }

    /** The clinic's one settings row (created on first use). */
    public static function current(): self
    {
        return self::query()->first() ?? self::query()->create(['name' => 'Jasmine Skin Clinic', 'tagline' => 'Where Science Meets Radiance', 'phone' => '0311 2222505'])->refresh();
    }
}
