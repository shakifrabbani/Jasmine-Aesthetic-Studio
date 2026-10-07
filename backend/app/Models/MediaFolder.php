<?php

declare(strict_types=1);

namespace App\Models;

use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class MediaFolder extends Model
{
    use HasFactory, HasUuid, SoftDeletes;

    protected $fillable = ['name'];

    protected $hidden = ['id'];

    public function media(): HasMany
    {
        return $this->hasMany(Media::class, 'folder_id');
    }
}
