<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\CmsStatus;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class HeroSlide extends Model
{
    use HasFactory, HasUuid, SoftDeletes;

    protected $fillable = [
        'badge_text', 'heading', 'highlighted_heading', 'description',
        'primary_button_text', 'primary_button_link', 'secondary_button_text', 'secondary_button_link',
        'hero_image_path', 'background_image_path', 'display_order', 'status',
    ];

    protected $hidden = ['id'];

    protected function casts(): array
    {
        return [
            'display_order' => 'integer',
            'status' => CmsStatus::class,
        ];
    }
}
