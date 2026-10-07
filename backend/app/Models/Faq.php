<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\FaqStatus;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Faq extends Model
{
    use HasFactory, HasUuid, SoftDeletes;

    protected $fillable = ['question', 'answer', 'category', 'display_order', 'status', 'is_featured'];

    protected $hidden = ['id'];

    protected function casts(): array
    {
        return [
            'display_order' => 'integer',
            'status' => FaqStatus::class,
            'is_featured' => 'boolean',
        ];
    }
}
