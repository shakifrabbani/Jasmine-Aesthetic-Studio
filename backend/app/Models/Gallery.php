<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\GalleryStatus;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Gallery extends Model
{
    use HasUuid, SoftDeletes;

    protected $fillable = [
        'title', 'alt_text', 'description', 'caption', 'category', 'image_path', 'is_featured',
        'display_order', 'status',
    ];

    protected $hidden = ['id'];

    protected function casts(): array
    {
        return [
            'is_featured' => 'boolean',
            'display_order' => 'integer',
            'status' => GalleryStatus::class,
        ];
    }
}
