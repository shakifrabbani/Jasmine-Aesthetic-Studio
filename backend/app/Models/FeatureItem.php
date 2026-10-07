<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\CmsStatus;
use App\Enums\FeatureGroup;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class FeatureItem extends Model
{
    use HasFactory, HasUuid, SoftDeletes;

    protected $fillable = ['group', 'icon', 'title', 'description', 'display_order', 'status'];

    protected $hidden = ['id'];

    protected function casts(): array
    {
        return [
            'group' => FeatureGroup::class,
            'display_order' => 'integer',
            'status' => CmsStatus::class,
        ];
    }
}
