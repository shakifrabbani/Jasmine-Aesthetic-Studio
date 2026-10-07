<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\CategoryStatus;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Category extends Model
{
    use HasUuid, SoftDeletes;

    protected $fillable = ['name', 'slug', 'image_path', 'status'];

    protected $hidden = ['id'];

    protected function casts(): array
    {
        return ['status' => CategoryStatus::class];
    }
}
