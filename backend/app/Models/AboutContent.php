<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Singleton — always exactly one row (id=1); see AboutContentService::current(). */
class AboutContent extends Model
{
    protected $table = 'about_content';

    protected $fillable = [
        'title', 'subtitle', 'description', 'images',
        'years_experience', 'happy_clients', 'expert_staff', 'services_count',
    ];

    protected function casts(): array
    {
        return [
            'images' => 'array',
            'years_experience' => 'integer',
            'happy_clients' => 'integer',
            'expert_staff' => 'integer',
            'services_count' => 'integer',
        ];
    }
}
