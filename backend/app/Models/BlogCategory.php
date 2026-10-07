<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\BlogCategoryStatus;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class BlogCategory extends Model
{
    use HasFactory, HasUuid, SoftDeletes;

    protected $fillable = ['name', 'slug', 'description', 'image_path', 'seo_title', 'seo_description', 'status'];

    protected $hidden = ['id'];

    protected function casts(): array
    {
        return ['status' => BlogCategoryStatus::class];
    }

    public function posts(): HasMany
    {
        return $this->hasMany(BlogPost::class);
    }
}
